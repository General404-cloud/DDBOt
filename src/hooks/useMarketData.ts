/**
 * useMarketData Hook - Subscribe to real-time market data for trading symbols
 * Automatically handles subscription lifecycle and memory cleanup
 */

import { useEffect, useState } from 'react';
import { getMarketDataService, MarketTick } from '@/external/bot-skeleton/services/api/market-data-service';

interface UseMarketDataOptions {
    symbols?: string[];
    onTickReceived?: (tick: MarketTick) => void;
}

interface MarketDataState {
    latestTicks: Map<string, MarketTick>;
    isConnected: boolean;
    subscriptionCount: number;
}

/**
 * Hook to subscribe to real-time market data
 * @param options - Configuration options for market data subscriptions
 * @returns Market data state and helper functions
 */
export const useMarketData = (options: UseMarketDataOptions = {}) => {
    const { symbols = [], onTickReceived } = options;
    const [state, setState] = useState<MarketDataState>({
        latestTicks: new Map(),
        isConnected: false,
        subscriptionCount: 0,
    });

    useEffect(() => {
        const marketDataService = getMarketDataService();

        // If no symbols provided, don't subscribe
        if (!symbols || symbols.length === 0) {
            return;
        }

        console.log('[useMarketData] Subscribing to symbols:', symbols);

        // Subscribe to each symbol
        const subscriptions = symbols.map(symbol => {
            const tickSubject = marketDataService.subscribeTicks(symbol);
            
            const subscription = tickSubject.subscribe({
                next: (tick: MarketTick) => {
                    setState(prevState => {
                        const updatedTicks = new Map(prevState.latestTicks);
                        updatedTicks.set(symbol, tick);
                        return {
                            ...prevState,
                            latestTicks: updatedTicks,
                        };
                    });

                    // Call external callback if provided
                    if (onTickReceived) {
                        onTickReceived(tick);
                    }
                },
                error: (error: Error) => {
                    console.error(`[useMarketData] Error for symbol ${symbol}:`, error);
                },
            });

            return { symbol, subscription };
        });

        // Subscribe to connection status
        const connectionSubscription = marketDataService.getConnectionStatus$().subscribe(connected => {
            setState(prevState => ({
                ...prevState,
                isConnected: connected,
            }));
        });

        // Update subscription count
        setState(prevState => ({
            ...prevState,
            subscriptionCount: symbols.length,
        }));

        // Cleanup on unmount
        return () => {
            console.log('[useMarketData] Cleaning up subscriptions for symbols:', symbols);
            subscriptions.forEach(({ subscription }) => {
                subscription.unsubscribe();
            });
            connectionSubscription.unsubscribe();
        };
    }, [symbols, onTickReceived]);

    // Helper function to get latest tick for a symbol
    const getLatestTick = (symbol: string): MarketTick | null => {
        return state.latestTicks.get(symbol) || null;
    };

    // Helper function to get all active symbols
    const getActiveSymbols = (): string[] => {
        return Array.from(state.latestTicks.keys());
    };

    // Helper function to get market snapshot
    const getSnapshot = (symbol: string) => {
        const marketDataService = getMarketDataService();
        return marketDataService.getSnapshot(symbol);
    };

    return {
        latestTicks: state.latestTicks,
        isConnected: state.isConnected,
        subscriptionCount: state.subscriptionCount,
        getLatestTick,
        getActiveSymbols,
        getSnapshot,
    };
};

/**
 * Hook to subscribe to multiple market data streams and aggregate results
 */
export const useMultipleMarketData = (symbolGroups: Map<string, string[]>) => {
    const [allTicks, setAllTicks] = useState<Map<string, MarketTick>>(new Map());
    const [groupStatus, setGroupStatus] = useState<Map<string, boolean>>(new Map());

    useEffect(() => {
        const marketDataService = getMarketDataService();
        const subscriptions: Array<{ unsubscribe: () => void }> = [];

        const handleTickReceived = (symbol: string) => (tick: MarketTick) => {
            setAllTicks(prevTicks => {
                const updated = new Map(prevTicks);
                updated.set(symbol, tick);
                return updated;
            });
        };

        // Subscribe to all symbols in all groups
        symbolGroups.forEach((symbols, groupName) => {
            symbols.forEach(symbol => {
                const tickSubject = marketDataService.subscribeTicks(symbol);
                const subscription = tickSubject.subscribe({
                    next: handleTickReceived(symbol),
                    error: (error: Error) => {
                        console.error(`[useMultipleMarketData] Error for ${symbol}:`, error);
                        setGroupStatus(prev => new Map(prev).set(groupName, false));
                    },
                });
                subscriptions.push(subscription);
            });

            setGroupStatus(prev => new Map(prev).set(groupName, true));
        });

        return () => {
            subscriptions.forEach(sub => sub.unsubscribe());
        };
    }, [symbolGroups]);

    return {
        allTicks,
        groupStatus,
    };
};

export default useMarketData;
