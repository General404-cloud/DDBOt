/**
 * usePortfolio Hook - Access and manage portfolio state
 * Provides reactive access to positions, P&L, and account metrics
 */

import { useContext } from 'react';
import { useLocalObservable } from 'mobx-react-lite';
import PortfolioStore from '@/stores/portfolio-store';

// Create a context for the portfolio store (optional, can also be passed directly)
let portfolioStoreInstance: PortfolioStore | null = null;

/**
 * Get or create the singleton portfolio store instance
 */
export const getPortfolioStore = (): PortfolioStore => {
    if (!portfolioStoreInstance) {
        portfolioStoreInstance = new PortfolioStore();
    }
    return portfolioStoreInstance;
};

/**
 * Reset portfolio store (useful for testing and logout)
 */
export const resetPortfolioStore = (): void => {
    if (portfolioStoreInstance) {
        portfolioStoreInstance.clear();
        portfolioStoreInstance = null;
    }
};

/**
 * Hook to access portfolio store
 * @returns Portfolio store instance
 */
export const usePortfolio = () => {
    return getPortfolioStore();
};

/**
 * Hook to subscribe to specific portfolio metrics
 */
export const usePortfolioMetrics = () => {
    const store = getPortfolioStore();

    return {
        balance: store.balance,
        equity: store.equity,
        usedMargin: store.usedMargin,
        availableMargin: store.availableMargin,
        marginLevel: store.marginLevel,
        totalPnL: store.totalPnL,
        totalPnLPercentage: store.totalPnLPercentage,
        positionCount: store.positionCount,
        riskStatus: store.riskStatus,
    };
};

/**
 * Hook to subscribe to open positions
 */
export const useOpenPositions = () => {
    const store = getPortfolioStore();

    return {
        positions: store.openPositions,
        isLoading: store.isLoadingPositions,
        error: store.positionError,
        count: store.positionCount,
        totalUnrealizedPnL: store.totalOpenPnL,
        totalUnrealizedPnLPercentage: store.totalOpenPnLPercentage,
    };
};

/**
 * Hook to subscribe to closed positions
 */
export const useClosedPositions = () => {
    const store = getPortfolioStore();

    return {
        positions: store.closedPositions,
        count: store.closedPositionCount,
        totalRealizedPnL: store.totalClosedPnL,
    };
};

/**
 * Hook to manage position updates
 */
export const usePositionManager = () => {
    const store = getPortfolioStore();

    return {
        addPosition: (position: any) => store.addPosition(position),
        removePosition: (contractId: string) => store.removePosition(contractId),
        updatePosition: (contractId: string, updates: any) => store.updatePosition(contractId, updates),
        getPositionsBySymbol: (symbol: string) => store.getPositionsBySymbol(symbol),
        getLargestWinningPosition: () => store.getLargestWinningPosition(),
        getLargestLosingPosition: () => store.getLargestLosingPosition(),
        getAverageEntryPrice: (symbol: string) => store.getAverageEntryPrice(symbol),
    };
};

export default usePortfolio;
