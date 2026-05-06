/**
 * useExecution Hook - Access and manage bot execution state
 * Provides execution logging, validation, and monitoring
 */

import { useEffect, useState } from 'react';
import {
    getBotExecutionService,
    ExecutionLog,
    ExecutionStatus,
    ExecutionMetrics,
} from '@/services/bot-execution-service';

interface UseExecutionOptions {
    botId?: string;
    onExecutionLogged?: (log: ExecutionLog) => void;
}

/**
 * Hook to access execution service and log trades
 */
export const useExecution = (options: UseExecutionOptions = {}) => {
    const { botId, onExecutionLogged } = options;
    const service = getBotExecutionService();
    const [metrics, setMetrics] = useState<ExecutionMetrics>(service.getMetrics());

    useEffect(() => {
        // Subscribe to metrics updates
        const metricsSubscription = service.getMetrics$().subscribe(newMetrics => {
            setMetrics(newMetrics);
        });

        // Subscribe to execution logs if callback provided
        let logsSubscription: any;
        if (onExecutionLogged) {
            logsSubscription = service.getExecutionLogs$().subscribe(log => {
                if (!botId || log.botId === botId) {
                    onExecutionLogged(log);
                }
            });
        }

        return () => {
            metricsSubscription.unsubscribe();
            if (logsSubscription) {
                logsSubscription.unsubscribe();
            }
        };
    }, [botId, onExecutionLogged]);

    const logExecution = (execution: ExecutionLog) => {
        service.logExecution(execution);
    };

    const validateExecution = (params: any) => {
        return service.validateBeforeExecution(params);
    };

    const getExecutionLogs = (limit?: number) => {
        if (botId) {
            return service.getExecutionLogs(botId, limit);
        }
        return service.getAllExecutionLogs(limit);
    };

    const getBotPerformance = () => {
        if (botId) {
            return service.getBotPerformance(botId);
        }
        return null;
    };

    return {
        metrics,
        logExecution,
        validateExecution,
        getExecutionLogs,
        getBotPerformance,
        calculateSlippage: (expected: number, actual: number, qty: number) =>
            service.calculateSlippage(expected, actual, qty),
        exportLogs: () => (botId ? service.exportLogs(botId) : service.exportLogs()),
    };
};

/**
 * Hook to monitor execution status in real-time
 */
export const useExecutionMonitor = (botId: string) => {
    const [logs, setLogs] = useState<ExecutionLog[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const service = getBotExecutionService();
        setIsLoading(true);

        // Get initial logs
        try {
            const initialLogs = service.getExecutionLogs(botId);
            setLogs(initialLogs);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to load execution logs');
        }

        setIsLoading(false);

        // Subscribe to new executions
        const subscription = service.getExecutionLogs$().subscribe((log: ExecutionLog) => {
            if (log.botId === botId) {
                setLogs(prev => [...prev, log]);
            }
        });

        return () => subscription.unsubscribe();
    }, [botId]);

    return {
        logs,
        isLoading,
        error,
        count: logs.length,
        successCount: logs.filter(l => l.status === ExecutionStatus.FILLED).length,
        failureCount: logs.filter(l => l.status === ExecutionStatus.ERROR).length,
    };
};

/**
 * Hook to track execution performance metrics
 */
export const useExecutionMetrics = (botId?: string) => {
    const [metrics, setMetrics] = useState<ExecutionMetrics>(getBotExecutionService().getMetrics());

    useEffect(() => {
        const service = getBotExecutionService();
        const subscription = service.getMetrics$().subscribe(newMetrics => {
            setMetrics(newMetrics);
        });

        return () => subscription.unsubscribe();
    }, []);

    return {
        total: metrics.totalExecutions,
        successful: metrics.successfulExecutions,
        failed: metrics.failedExecutions,
        rate: metrics.executionRate.toFixed(1),
        totalSlippage: metrics.totalSlippage.toFixed(2),
        avgSlippage: metrics.averageSlippage.toFixed(6),
    };
};

export default useExecution;
