/**
 * MarketDataService - Handles real-time market data streaming from Deriv API
 * Provides tick subscriptions, price feeds, and market data caching
 */

import { BehaviorSubject, Subject } from 'rxjs';
import type { Tick } from '@deriv/api-types';

export interface MarketTick {
    symbol: string;
    bid: number;
    ask: number;
    epoch: number;
    quote: number;
}

export interface MarketDataSnapshot {
    symbol: string;
    lastTick: MarketTick | null;
    tickCount: number;
    bidAskSpread: number;
}

class MarketDataService {
    private tickSubscriptions: Map<string, Subject<MarketTick>> = new Map();
    private tickCache: Map<string, MarketTick[]> = new Map();
    private maxCacheSize = 1000; // Keep last 1000 ticks per symbol
    private activeSubscriptions: Map<string, { unsubscribe: () => void }> = new Map();

    // Observable streams for external consumers
    private marketDataUpdates$ = new Subject<MarketTick>();
    private connectionStatus$ = new BehaviorSubject<boolean>(false);

    constructor() {
        console.log('[MarketDataService] Initialized');
    }

    /**
     * Subscribe to real-time tick updates for a symbol
     * Returns a Subject that emits new ticks as they arrive
     */
    subscribeTicks(symbol: string): Subject<MarketTick> {
        if (this.tickSubscriptions.has(symbol)) {
            return this.tickSubscriptions.get(symbol)!;
        }

        const tickSubject = new Subject<MarketTick>();
        this.tickSubscriptions.set(symbol, tickSubject);

        // Initialize cache for this symbol
        if (!this.tickCache.has(symbol)) {
            this.tickCache.set(symbol, []);
        }

        console.log(`[MarketDataService] Subscribed to ticks for ${symbol}`);

        return tickSubject;
    }

    /**
     * Unsubscribe from tick updates for a symbol
     */
    unsubscribeTicks(symbol: string): void {
        const subscription = this.activeSubscriptions.get(symbol);
        if (subscription) {
            subscription.unsubscribe();
            this.activeSubscriptions.delete(symbol);
        }

        const subject = this.tickSubscriptions.get(symbol);
        if (subject) {
            subject.complete();
            this.tickSubscriptions.delete(symbol);
        }

        // Keep cache but clear old data to prevent memory leak
        const cache = this.tickCache.get(symbol);
        if (cache) {
            cache.splice(0, Math.max(0, cache.length - 100)); // Keep last 100
        }

        console.log(`[MarketDataService] Unsubscribed from ticks for ${symbol}`);
    }

    /**
     * Process incoming tick data from API
     */
    onTickReceived(tick: any): void {
        try {
            const marketTick = this.parseTick(tick);
            if (!marketTick) return;

            const { symbol } = marketTick;

            // Update cache
            const cache = this.tickCache.get(symbol) || [];
            cache.push(marketTick);

            // Maintain cache size limit
            if (cache.length > this.maxCacheSize) {
                cache.shift();
            }
            this.tickCache.set(symbol, cache);

            // Emit to subscribed consumers
            const subject = this.tickSubscriptions.get(symbol);
            if (subject) {
                subject.next(marketTick);
            }

            // Emit global market data updates
            this.marketDataUpdates$.next(marketTick);
        } catch (error) {
            console.error('[MarketDataService] Error processing tick:', error);
        }
    }

    /**
     * Get cached ticks for a symbol
     */
    getCachedTicks(symbol: string, limit?: number): MarketTick[] {
        const cache = this.tickCache.get(symbol) || [];
        if (limit) {
            return cache.slice(-limit);
        }
        return [...cache];
    }

    /**
     * Get the latest tick for a symbol
     */
    getLatestTick(symbol: string): MarketTick | null {
        const cache = this.tickCache.get(symbol);
        if (!cache || cache.length === 0) return null;
        return cache[cache.length - 1];
    }

    /**
     * Get market data snapshot for a symbol
     */
    getSnapshot(symbol: string): MarketDataSnapshot {
        const lastTick = this.getLatestTick(symbol);
        const cache = this.tickCache.get(symbol) || [];

        return {
            symbol,
            lastTick,
            tickCount: cache.length,
            bidAskSpread: lastTick ? this.calculateSpread(lastTick) : 0,
        };
    }

    /**
     * Calculate bid-ask spread (in pips)
     */
    private calculateSpread(tick: MarketTick): number {
        if (tick.ask <= 0 || tick.bid <= 0) return 0;
        return tick.ask - tick.bid;
    }

    /**
     * Parse raw tick data from Deriv API
     */
    private parseTick(data: any): MarketTick | null {
        try {
            if (data.error) {
                console.warn('[MarketDataService] Tick error:', data.error);
                return null;
            }

            const tick = data.tick || data;
            if (!tick.symbol || tick.quote === undefined || tick.epoch === undefined) {
                return null;
            }

            return {
                symbol: tick.symbol,
                bid: tick.bid || tick.quote,
                ask: tick.ask || tick.quote,
                epoch: +tick.epoch,
                quote: +tick.quote,
            };
        } catch (error) {
            console.error('[MarketDataService] Error parsing tick:', error);
            return null;
        }
    }

    /**
     * Set connection status
     */
    setConnectionStatus(connected: boolean): void {
        this.connectionStatus$.next(connected);
        console.log(`[MarketDataService] Connection status: ${connected ? 'connected' : 'disconnected'}`);
    }

    /**
     * Get connection status observable
     */
    getConnectionStatus$() {
        return this.connectionStatus$.asObservable();
    }

    /**
     * Get market data updates observable
     */
    getMarketDataUpdates$() {
        return this.marketDataUpdates$.asObservable();
    }

    /**
     * Get all active subscriptions
     */
    getActiveSymbols(): string[] {
        return Array.from(this.tickSubscriptions.keys());
    }

    /**
     * Cleanup and teardown
     */
    destroy(): void {
        // Unsubscribe from all symbols
        this.getActiveSymbols().forEach(symbol => {
            this.unsubscribeTicks(symbol);
        });

        // Complete all subjects
        this.marketDataUpdates$.complete();
        this.connectionStatus$.complete();

        // Clear caches
        this.tickCache.clear();
        this.tickSubscriptions.clear();
        this.activeSubscriptions.clear();

        console.log('[MarketDataService] Destroyed');
    }
}

// Singleton instance
let instance: MarketDataService | null = null;

export const getMarketDataService = (): MarketDataService => {
    if (!instance) {
        instance = new MarketDataService();
    }
    return instance;
};

export const destroyMarketDataService = (): void => {
    if (instance) {
        instance.destroy();
        instance = null;
    }
};

export default MarketDataService;
