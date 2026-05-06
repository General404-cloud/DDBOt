/**
 * BotExecutionService - Handles bot trade execution, logging, and monitoring
 * Provides comprehensive execution tracking and error handling
 */

import { BehaviorSubject, Subject } from 'rxjs';

export enum ExecutionStatus {
    PENDING = 'pending',
    FILLED = 'filled',
    PARTIAL_FILL = 'partial_fill',
    CANCELLED = 'cancelled',
    REJECTED = 'rejected',
    ERROR = 'error',
}

export interface ExecutionLog {
    id: string;
    timestamp: number;
    botId: string;
    symbol: string;
    action: 'BUY' | 'SELL' | 'CLOSE';
    quantity: number;
    price: number;
    status: ExecutionStatus;
    message?: string;
    filledQuantity?: number;
    error?: string;
    slippage?: number;
}

export interface ExecutionMetrics {
    totalExecutions: number;
    successfulExecutions: number;
    failedExecutions: number;
    totalSlippage: number;
    averageSlippage: number;
    executionRate: number;
}

class BotExecutionService {
    private executionLogs: ExecutionLog[] = [];
    private maxLogsSize = 10000; // Keep last 10k executions
    private executionLogs$ = new Subject<ExecutionLog>();
    private metrics$ = new BehaviorSubject<ExecutionMetrics>(this.getInitialMetrics());

    constructor() {
        console.log('[BotExecutionService] Initialized');
    }

    /**
     * Log a trade execution
     */
    logExecution(execution: ExecutionLog): void {
        try {
            // Validate execution data
            if (!execution.botId || !execution.symbol) {
                console.error('[BotExecutionService] Invalid execution data:', execution);
                return;
            }

            // Add timestamp if not provided
            if (!execution.timestamp) {
                execution.timestamp = Date.now();
            }

            // Add to logs
            this.executionLogs.push(execution);

            // Maintain size limit
            if (this.executionLogs.length > this.maxLogsSize) {
                this.executionLogs.shift();
            }

            // Emit execution event
            this.executionLogs$.next(execution);

            // Update metrics
            this.updateMetrics();

            // Log to console
            this.logToConsole(execution);
        } catch (error) {
            console.error('[BotExecutionService] Error logging execution:', error);
        }
    }

    /**
     * Pre-trade validation - check if order can be placed
     */
    validateBeforeExecution(params: {
        botId: string;
        symbol: string;
        quantity: number;
        price: number;
        availableMargin?: number;
        requiredMargin?: number;
    }): { valid: boolean; error?: string } {
        const { botId, symbol, quantity, price, availableMargin, requiredMargin } = params;

        // Basic validation
        if (!botId || !symbol) {
            return { valid: false, error: 'Invalid bot ID or symbol' };
        }

        if (quantity <= 0) {
            return { valid: false, error: 'Quantity must be greater than 0' };
        }

        if (price <= 0) {
            return { valid: false, error: 'Price must be greater than 0' };
        }

        // Margin validation
        if (availableMargin !== undefined && requiredMargin !== undefined) {
            if (requiredMargin > availableMargin) {
                return {
                    valid: false,
                    error: `Insufficient margin. Required: ${requiredMargin}, Available: ${availableMargin}`,
                };
            }
        }

        return { valid: true };
    }

    /**
     * Get execution logs for a specific bot
     */
    getExecutionLogs(botId: string, limit?: number): ExecutionLog[] {
        let logs = this.executionLogs.filter(log => log.botId === botId);
        if (limit) {
            logs = logs.slice(-limit);
        }
        return logs;
    }

    /**
     * Get execution logs for a symbol
     */
    getExecutionsBySymbol(symbol: string, limit?: number): ExecutionLog[] {
        let logs = this.executionLogs.filter(log => log.symbol === symbol);
        if (limit) {
            logs = logs.slice(-limit);
        }
        return logs;
    }

    /**
     * Get all execution logs
     */
    getAllExecutionLogs(limit?: number): ExecutionLog[] {
        if (limit) {
            return this.executionLogs.slice(-limit);
        }
        return [...this.executionLogs];
    }

    /**
     * Get execution metrics
     */
    getMetrics(): ExecutionMetrics {
        return this.metrics$.getValue();
    }

    /**
     * Calculate slippage for an execution
     * Slippage = (Expected Price - Actual Price) * Quantity
     */
    calculateSlippage(expectedPrice: number, actualPrice: number, quantity: number): number {
        return Math.abs((expectedPrice - actualPrice) * quantity);
    }

    /**
     * Get execution performance for a bot
     */
    getBotPerformance(botId: string) {
        const logs = this.getExecutionLogs(botId);

        const buys = logs.filter(l => l.action === 'BUY' && l.status === ExecutionStatus.FILLED);
        const sells = logs.filter(l => l.action === 'SELL' && l.status === ExecutionStatus.FILLED);
        const closes = logs.filter(l => l.action === 'CLOSE' && l.status === ExecutionStatus.FILLED);
        const errors = logs.filter(l => l.status === ExecutionStatus.ERROR);

        const totalQuantity = buys.reduce((sum, log) => sum + (log.filledQuantity || log.quantity), 0);
        const totalSlippage = logs.reduce((sum, log) => sum + (log.slippage || 0), 0);

        return {
            botId,
            totalExecutions: logs.length,
            successfulExecutions: buys.length + sells.length + closes.length,
            failedExecutions: errors.length,
            buys: buys.length,
            sells: sells.length,
            closes: closes.length,
            totalQuantity,
            totalSlippage,
            averageSlippage: logs.length > 0 ? totalSlippage / logs.length : 0,
            executionRate: logs.length > 0 ? ((buys.length + sells.length) / logs.length) * 100 : 0,
        };
    }

    /**
     * Clear all execution logs (useful for testing)
     */
    clearLogs(): void {
        this.executionLogs = [];
        this.updateMetrics();
        console.log('[BotExecutionService] Execution logs cleared');
    }

    /**
     * Get execution logs as observable stream
     */
    getExecutionLogs$() {
        return this.executionLogs$.asObservable();
    }

    /**
     * Get metrics as observable stream
     */
    getMetrics$() {
        return this.metrics$.asObservable();
    }

    /**
     * Export execution logs to JSON
     */
    exportLogs(botId?: string): string {
        const logs = botId ? this.getExecutionLogs(botId) : this.getAllExecutionLogs();
        return JSON.stringify(logs, null, 2);
    }

    // Private helpers

    private getInitialMetrics(): ExecutionMetrics {
        return {
            totalExecutions: 0,
            successfulExecutions: 0,
            failedExecutions: 0,
            totalSlippage: 0,
            averageSlippage: 0,
            executionRate: 0,
        };
    }

    private updateMetrics(): void {
        const successful = this.executionLogs.filter(
            log => log.status === ExecutionStatus.FILLED || log.status === ExecutionStatus.PARTIAL_FILL
        );
        const failed = this.executionLogs.filter(log => log.status === ExecutionStatus.ERROR);
        const totalSlippage = this.executionLogs.reduce((sum, log) => sum + (log.slippage || 0), 0);

        const metrics: ExecutionMetrics = {
            totalExecutions: this.executionLogs.length,
            successfulExecutions: successful.length,
            failedExecutions: failed.length,
            totalSlippage,
            averageSlippage: this.executionLogs.length > 0 ? totalSlippage / this.executionLogs.length : 0,
            executionRate: this.executionLogs.length > 0 ? (successful.length / this.executionLogs.length) * 100 : 0,
        };

        this.metrics$.next(metrics);
    }

    private logToConsole(execution: ExecutionLog): void {
        const statusEmoji = {
            [ExecutionStatus.FILLED]: '✓',
            [ExecutionStatus.PARTIAL_FILL]: '◐',
            [ExecutionStatus.PENDING]: '⏳',
            [ExecutionStatus.CANCELLED]: '✕',
            [ExecutionStatus.REJECTED]: '✗',
            [ExecutionStatus.ERROR]: '⚠️',
        };

        const emoji = statusEmoji[execution.status] || '?';
        const message = `${emoji} [${execution.action}] ${execution.symbol} x${execution.quantity} @ ${execution.price}`;

        if (execution.status === ExecutionStatus.ERROR) {
            console.error(`[BotExecutionService] ${message}`, execution.error);
        } else if (execution.status === ExecutionStatus.FILLED) {
            console.log(`[BotExecutionService] ${message}`);
        } else {
            console.warn(`[BotExecutionService] ${message}`);
        }
    }
}

// Singleton instance
let instance: BotExecutionService | null = null;

export const getBotExecutionService = (): BotExecutionService => {
    if (!instance) {
        instance = new BotExecutionService();
    }
    return instance;
};

export const resetBotExecutionService = (): void => {
    if (instance) {
        instance.clearLogs();
        instance = null;
    }
};

export default BotExecutionService;
