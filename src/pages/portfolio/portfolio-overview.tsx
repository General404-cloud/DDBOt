/**
 * Portfolio Overview Page
 * Displays account balance, equity, margin information, and summary metrics
 */

import React, { useEffect } from 'react';
import { observer } from 'mobx-react-lite';
import { usePortfolioMetrics, useOpenPositions, usePortfolio } from '@/hooks/usePortfolio';

const PortfolioOverview: React.FC = observer(() => {
    const portfolio = usePortfolio();
    const metrics = usePortfolioMetrics();
    const positions = useOpenPositions();

    useEffect(() => {
        console.log('[PortfolioOverview] Component mounted');
        return () => {
            console.log('[PortfolioOverview] Component unmounted');
        };
    }, []);

    const formatCurrency = (value: number, currency: string = 'USD') => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency,
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        }).format(value);
    };

    const formatPercentage = (value: number) => {
        const sign = value >= 0 ? '+' : '';
        return `${sign}${value.toFixed(2)}%`;
    };

    const getRiskStatusColor = (status: string) => {
        switch (status) {
            case 'safe':
                return 'text-green-600';
            case 'warning':
                return 'text-yellow-600';
            case 'critical':
                return 'text-red-600';
            default:
                return 'text-gray-600';
        }
    };

    const getRiskStatusBgColor = (status: string) => {
        switch (status) {
            case 'safe':
                return 'bg-green-50';
            case 'warning':
                return 'bg-yellow-50';
            case 'critical':
                return 'bg-red-50';
            default:
                return 'bg-gray-50';
        }
    };

    return (
        <div className="min-h-screen bg-background p-4 md:p-8">
            <div className="max-w-6xl mx-auto">
                {/* Header */}
                <div className="mb-8">
                    <h1 className="text-3xl font-bold text-foreground mb-2">Portfolio Overview</h1>
                    <p className="text-muted-foreground">
                        Real-time account metrics and position summary
                    </p>
                </div>

                {/* Main Metrics Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
                    {/* Balance Card */}
                    <div className="bg-card rounded-lg border border-border p-6 shadow-sm">
                        <div className="flex items-center justify-between mb-2">
                            <h3 className="text-sm font-medium text-muted-foreground">Account Balance</h3>
                            <span className="text-2xl">💰</span>
                        </div>
                        <p className="text-2xl font-bold text-foreground">
                            {formatCurrency(metrics.balance, portfolio.currency)}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                            Last updated: {new Date(portfolio.lastUpdated).toLocaleTimeString()}
                        </p>
                    </div>

                    {/* Equity Card */}
                    <div className="bg-card rounded-lg border border-border p-6 shadow-sm">
                        <div className="flex items-center justify-between mb-2">
                            <h3 className="text-sm font-medium text-muted-foreground">Total Equity</h3>
                            <span className="text-2xl">📊</span>
                        </div>
                        <p className="text-2xl font-bold text-foreground">
                            {formatCurrency(metrics.equity, portfolio.currency)}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                            Balance + Unrealized P&L
                        </p>
                    </div>

                    {/* Total P&L Card */}
                    <div className={`rounded-lg border border-border p-6 shadow-sm ${
                        metrics.totalPnL >= 0 ? 'bg-green-50' : 'bg-red-50'
                    }`}>
                        <div className="flex items-center justify-between mb-2">
                            <h3 className="text-sm font-medium text-muted-foreground">Total P&L</h3>
                            <span className="text-2xl">{metrics.totalPnL >= 0 ? '📈' : '📉'}</span>
                        </div>
                        <p className={`text-2xl font-bold ${metrics.totalPnL >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                            {formatCurrency(metrics.totalPnL, portfolio.currency)}
                        </p>
                        <p className={`text-xs mt-1 ${metrics.totalPnL >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                            {formatPercentage(metrics.totalPnLPercentage)}
                        </p>
                    </div>
                </div>

                {/* Margin & Risk Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
                    {/* Margin Info Card */}
                    <div className="bg-card rounded-lg border border-border p-6 shadow-sm">
                        <h3 className="text-sm font-medium text-muted-foreground mb-4">Margin Information</h3>
                        <div className="space-y-3">
                            <div className="flex justify-between items-center">
                                <span className="text-sm text-muted-foreground">Used Margin</span>
                                <span className="font-semibold text-foreground">
                                    {formatCurrency(metrics.usedMargin, portfolio.currency)}
                                </span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-sm text-muted-foreground">Available Margin</span>
                                <span className="font-semibold text-foreground">
                                    {formatCurrency(metrics.availableMargin, portfolio.currency)}
                                </span>
                            </div>
                            {/* Margin Progress Bar */}
                            <div className="mt-4">
                                <div className="flex justify-between items-center mb-2">
                                    <span className="text-xs text-muted-foreground">Margin Level</span>
                                    <span className={`text-sm font-bold ${getRiskStatusColor(metrics.riskStatus)}`}>
                                        {metrics.marginLevel.toFixed(1)}%
                                    </span>
                                </div>
                                <div className="w-full bg-gray-200 rounded-full h-2">
                                    <div
                                        className={`h-2 rounded-full transition-all ${
                                            metrics.riskStatus === 'safe'
                                                ? 'bg-green-500'
                                                : metrics.riskStatus === 'warning'
                                                    ? 'bg-yellow-500'
                                                    : 'bg-red-500'
                                        }`}
                                        style={{ width: `${Math.min(metrics.marginLevel, 100)}%` }}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Risk Status Card */}
                    <div className={`rounded-lg border border-border p-6 shadow-sm ${getRiskStatusBgColor(metrics.riskStatus)}`}>
                        <h3 className="text-sm font-medium text-muted-foreground mb-4">Risk Status</h3>
                        <div className="flex flex-col items-center justify-center py-6">
                            <div className={`text-4xl font-bold ${getRiskStatusColor(metrics.riskStatus)} mb-2`}>
                                {metrics.riskStatus === 'safe' ? '✓' : metrics.riskStatus === 'warning' ? '⚠' : '✕'}
                            </div>
                            <p className={`text-lg font-semibold capitalize ${getRiskStatusColor(metrics.riskStatus)}`}>
                                {metrics.riskStatus}
                            </p>
                            <p className="text-sm text-muted-foreground mt-2">
                                {metrics.riskStatus === 'safe' && 'Account is in good standing'}
                                {metrics.riskStatus === 'warning' && 'Monitor your positions carefully'}
                                {metrics.riskStatus === 'critical' && 'Close positions immediately'}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Positions Summary */}
                <div className="bg-card rounded-lg border border-border p-6 shadow-sm">
                    <h3 className="text-lg font-semibold text-foreground mb-4">Open Positions Summary</h3>
                    {positions.count === 0 ? (
                        <div className="text-center py-8">
                            <p className="text-muted-foreground">No open positions</p>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div>
                                    <p className="text-sm text-muted-foreground">Open Positions</p>
                                    <p className="text-2xl font-bold text-foreground">{positions.count}</p>
                                </div>
                                <div>
                                    <p className="text-sm text-muted-foreground">Unrealized P&L</p>
                                    <p className={`text-2xl font-bold ${
                                        positions.totalUnrealizedPnL >= 0 ? 'text-green-600' : 'text-red-600'
                                    }`}>
                                        {formatCurrency(positions.totalUnrealizedPnL, portfolio.currency)}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-sm text-muted-foreground">Return %</p>
                                    <p className={`text-2xl font-bold ${
                                        positions.totalUnrealizedPnLPercentage >= 0 ? 'text-green-600' : 'text-red-600'
                                    }`}>
                                        {formatPercentage(positions.totalUnrealizedPnLPercentage)}
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Loading State */}
                {positions.isLoading && (
                    <div className="mt-4 text-center">
                        <p className="text-muted-foreground">Updating portfolio...</p>
                    </div>
                )}

                {/* Error State */}
                {positions.error && (
                    <div className="mt-4 bg-red-50 rounded-lg border border-red-200 p-4">
                        <p className="text-red-700 text-sm">{positions.error}</p>
                    </div>
                )}
            </div>
        </div>
    );
});

PortfolioOverview.displayName = 'PortfolioOverview';

export default PortfolioOverview;
