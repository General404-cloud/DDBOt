/**
 * PortfolioStore - Manages portfolio state including open positions, P&L, and account metrics
 * Uses MobX for reactive state management
 */

import { action, computed, makeObservable, observable } from 'mobx';
import type { Balance, GetOpenPositions } from '@deriv/api-types';

export interface Position {
    contractId: string;
    symbol: string;
    type: string;
    entryPrice: number;
    currentPrice: number;
    quantity: number;
    openTime: number;
    unrealizedPnL: number;
    unrealizedPnLPercentage: number;
    commission?: number;
    riskReward?: number;
}

export interface PortfolioMetrics {
    totalBalance: number;
    totalEquity: number;
    usedMargin: number;
    availableMargin: number;
    marginLevel: number;
    totalUnrealizedPnL: number;
    totalUnrealizedPnLPercentage: number;
    totalRealizedPnL: number;
}

export default class PortfolioStore {
    openPositions: Position[] = [];
    closedPositions: Position[] = [];
    balance: number = 0;
    equity: number = 0;
    usedMargin: number = 0;
    availableMargin: number = 0;
    marginLevel: number = 0;
    currency: string = 'USD';
    lastUpdated: number = 0;
    isLoadingPositions: boolean = false;
    positionError: string | null = null;

    constructor() {
        makeObservable(this, {
            openPositions: observable,
            closedPositions: observable,
            balance: observable,
            equity: observable,
            usedMargin: observable,
            availableMargin: observable,
            marginLevel: observable,
            currency: observable,
            lastUpdated: observable,
            isLoadingPositions: observable,
            positionError: observable,

            // Computed properties
            totalOpenPnL: computed,
            totalOpenPnLPercentage: computed,
            totalClosedPnL: computed,
            totalPnL: computed,
            totalPnLPercentage: computed,
            positionCount: computed,
            closedPositionCount: computed,
            metrics: computed,
            hasPositions: computed,
            riskStatus: computed,

            // Actions
            setOpenPositions: action,
            setClosedPositions: action,
            setBalance: action,
            setEquity: action,
            setMarginInfo: action,
            addPosition: action,
            removePosition: action,
            updatePosition: action,
            setLoading: action,
            setError: action,
            clear: action,
        });
    }

    // Computed: Total unrealized P&L from open positions
    get totalOpenPnL(): number {
        return this.openPositions.reduce((sum, pos) => sum + pos.unrealizedPnL, 0);
    }

    // Computed: Total unrealized P&L percentage
    get totalOpenPnLPercentage(): number {
        if (this.balance === 0) return 0;
        return (this.totalOpenPnL / this.balance) * 100;
    }

    // Computed: Total realized P&L from closed positions
    get totalClosedPnL(): number {
        return this.closedPositions.reduce((sum, pos) => sum + pos.unrealizedPnL, 0);
    }

    // Computed: Total P&L (open + closed)
    get totalPnL(): number {
        return this.totalOpenPnL + this.totalClosedPnL;
    }

    // Computed: Total P&L percentage
    get totalPnLPercentage(): number {
        if (this.balance === 0) return 0;
        return (this.totalPnL / this.balance) * 100;
    }

    // Computed: Count of open positions
    get positionCount(): number {
        return this.openPositions.length;
    }

    // Computed: Count of closed positions
    get closedPositionCount(): number {
        return this.closedPositions.length;
    }

    // Computed: Complete portfolio metrics
    get metrics(): PortfolioMetrics {
        return {
            totalBalance: this.balance,
            totalEquity: this.equity,
            usedMargin: this.usedMargin,
            availableMargin: this.availableMargin,
            marginLevel: this.marginLevel,
            totalUnrealizedPnL: this.totalOpenPnL,
            totalUnrealizedPnLPercentage: this.totalOpenPnLPercentage,
            totalRealizedPnL: this.totalClosedPnL,
        };
    }

    // Computed: Whether portfolio has any positions
    get hasPositions(): boolean {
        return this.openPositions.length > 0;
    }

    // Computed: Risk status based on margin level
    get riskStatus(): 'safe' | 'warning' | 'critical' {
        if (this.marginLevel > 100) return 'safe';
        if (this.marginLevel > 50) return 'warning';
        return 'critical';
    }

    // Action: Set open positions
    setOpenPositions(positions: Position[]): void {
        this.openPositions = positions;
        this.lastUpdated = Date.now();
    }

    // Action: Set closed positions
    setClosedPositions(positions: Position[]): void {
        this.closedPositions = positions;
    }

    // Action: Set account balance
    setBalance(balance: number, currency: string = 'USD'): void {
        this.balance = balance;
        this.currency = currency;
    }

    // Action: Set account equity
    setEquity(equity: number): void {
        this.equity = equity;
    }

    // Action: Set margin information
    setMarginInfo(usedMargin: number, availableMargin: number): void {
        this.usedMargin = usedMargin;
        this.availableMargin = availableMargin;
        this.marginLevel = availableMargin > 0 ? (usedMargin / availableMargin) * 100 : 0;
    }

    // Action: Add a new position
    addPosition(position: Position): void {
        // Check if position already exists
        const existingIndex = this.openPositions.findIndex(p => p.contractId === position.contractId);
        if (existingIndex >= 0) {
            this.openPositions[existingIndex] = position;
        } else {
            this.openPositions.push(position);
        }
        this.lastUpdated = Date.now();
    }

    // Action: Remove a position
    removePosition(contractId: string): void {
        const index = this.openPositions.findIndex(p => p.contractId === contractId);
        if (index >= 0) {
            const removed = this.openPositions.splice(index, 1)[0];
            this.closedPositions.push(removed);
            this.lastUpdated = Date.now();
        }
    }

    // Action: Update position metrics (price, P&L, etc.)
    updatePosition(contractId: string, updates: Partial<Position>): void {
        const position = this.openPositions.find(p => p.contractId === contractId);
        if (position) {
            Object.assign(position, updates);
            this.lastUpdated = Date.now();
        }
    }

    // Action: Set loading state
    setLoading(loading: boolean): void {
        this.isLoadingPositions = loading;
    }

    // Action: Set error state
    setError(error: string | null): void {
        this.positionError = error;
    }

    // Action: Clear all portfolio data
    clear(): void {
        this.openPositions = [];
        this.closedPositions = [];
        this.balance = 0;
        this.equity = 0;
        this.usedMargin = 0;
        this.availableMargin = 0;
        this.marginLevel = 0;
        this.positionError = null;
        this.lastUpdated = 0;
    }

    // Helper: Calculate P&L for a position
    calculatePositionPnL(position: Position): number {
        const pnl = (position.currentPrice - position.entryPrice) * position.quantity;
        if (position.commission) {
            return pnl - position.commission;
        }
        return pnl;
    }

    // Helper: Calculate P&L percentage for a position
    calculatePositionPnLPercentage(position: Position): number {
        if (position.entryPrice === 0) return 0;
        return ((position.currentPrice - position.entryPrice) / position.entryPrice) * 100;
    }

    // Helper: Get positions by symbol
    getPositionsBySymbol(symbol: string): Position[] {
        return this.openPositions.filter(p => p.symbol === symbol);
    }

    // Helper: Get largest winning position
    getLargestWinningPosition(): Position | null {
        const winning = this.openPositions.filter(p => p.unrealizedPnL > 0);
        if (winning.length === 0) return null;
        return winning.reduce((max, pos) => (pos.unrealizedPnL > max.unrealizedPnL ? pos : max));
    }

    // Helper: Get largest losing position
    getLargestLosingPosition(): Position | null {
        const losing = this.openPositions.filter(p => p.unrealizedPnL < 0);
        if (losing.length === 0) return null;
        return losing.reduce((max, pos) => (Math.abs(pos.unrealizedPnL) > Math.abs(max.unrealizedPnL) ? pos : max));
    }

    // Helper: Get average entry price for a symbol
    getAverageEntryPrice(symbol: string): number {
        const positions = this.getPositionsBySymbol(symbol);
        if (positions.length === 0) return 0;
        const totalValue = positions.reduce((sum, p) => sum + p.entryPrice * p.quantity, 0);
        const totalQuantity = positions.reduce((sum, p) => sum + p.quantity, 0);
        return totalQuantity > 0 ? totalValue / totalQuantity : 0;
    }
}
