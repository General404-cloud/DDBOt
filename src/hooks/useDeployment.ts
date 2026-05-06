/**
 * useDeployment Hook - Manage bot deployment on Deriv platform
 * Provides deployment lifecycle management and monitoring
 */

import { useEffect, useState } from 'react';
import {
    getBotDeploymentService,
    BotDeploymentConfig,
    BotDeploymentMetadata,
    DeploymentStatus,
} from '@/services/bot-deployment-service';

interface UseDeploymentOptions {
    botId?: string;
    onDeploymentStatusChanged?: (status: DeploymentStatus) => void;
    onDeploymentError?: (error: string) => void;
}

/**
 * Hook to manage bot deployment
 */
export const useDeployment = (options: UseDeploymentOptions = {}) => {
    const { botId, onDeploymentStatusChanged, onDeploymentError } = options;
    const service = getBotDeploymentService();

    const [status, setStatus] = useState<DeploymentStatus>(DeploymentStatus.IDLE);
    const [isDeploying, setIsDeploying] = useState(false);
    const [deploymentError, setDeploymentError] = useState<string | null>(null);
    const [lastDeploymentId, setLastDeploymentId] = useState<string | null>(null);

    useEffect(() => {
        // Subscribe to status changes
        const statusSubscription = service.getStatus$().subscribe(newStatus => {
            setStatus(newStatus);
            onDeploymentStatusChanged?.(newStatus);
        });

        // Subscribe to errors
        const errorSubscription = service.getDeploymentErrors$().subscribe(({ error }) => {
            setDeploymentError(error);
            onDeploymentError?.(error);
        });

        return () => {
            statusSubscription.unsubscribe();
            errorSubscription.unsubscribe();
        };
    }, [onDeploymentStatusChanged, onDeploymentError]);

    const deployBot = async (config: BotDeploymentConfig) => {
        setIsDeploying(true);
        setDeploymentError(null);

        try {
            const result = await service.deployBot(config);
            if (result.success) {
                setLastDeploymentId(result.deploymentId);
            } else {
                setDeploymentError(result.error || 'Deployment failed');
            }
            return result;
        } finally {
            setIsDeploying(false);
        }
    };

    const pauseBot = async (deploymentId: string) => {
        const success = await service.pauseBot(deploymentId);
        if (!success) {
            setDeploymentError('Failed to pause bot');
        }
        return success;
    };

    const resumeBot = async (deploymentId: string) => {
        const success = await service.resumeBot(deploymentId);
        if (!success) {
            setDeploymentError('Failed to resume bot');
        }
        return success;
    };

    const stopBot = async (deploymentId: string) => {
        const success = await service.stopBot(deploymentId);
        if (!success) {
            setDeploymentError('Failed to stop bot');
        }
        return success;
    };

    const validateConfig = (config: BotDeploymentConfig) => {
        return service.validateConfiguration(config);
    };

    return {
        status,
        isDeploying,
        error: deploymentError,
        lastDeploymentId,
        deployBot,
        pauseBot,
        resumeBot,
        stopBot,
        validateConfig,
    };
};

/**
 * Hook to monitor active deployments
 */
export const useDeploymentMonitor = (deploymentId?: string) => {
    const [deployment, setDeployment] = useState<BotDeploymentMetadata | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!deploymentId) {
            setIsLoading(false);
            return;
        }

        const service = getBotDeploymentService();
        setIsLoading(true);

        // Get initial deployment
        try {
            const dep = service.getDeployment(deploymentId);
            setDeployment(dep);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to load deployment');
        }

        setIsLoading(false);

        // Subscribe to updates
        const subscription = service.getDeploymentUpdates$().subscribe((updated: BotDeploymentMetadata) => {
            if (updated.deploymentId === deploymentId) {
                setDeployment(updated);
            }
        });

        return () => subscription.unsubscribe();
    }, [deploymentId]);

    return {
        deployment,
        isLoading,
        error,
        status: deployment?.status,
        logs: deployment?.logs || [],
    };
};

/**
 * Hook to track all active deployments
 */
export const useActiveDeployments = () => {
    const [deployments, setDeployments] = useState<BotDeploymentMetadata[]>([]);

    useEffect(() => {
        const service = getBotDeploymentService();

        // Get initial active deployments
        setDeployments(service.getActiveDeployments());

        // Subscribe to updates
        const subscription = service.getDeploymentUpdates$().subscribe(() => {
            setDeployments(service.getActiveDeployments());
        });

        return () => subscription.unsubscribe();
    }, []);

    return {
        deployments,
        count: deployments.length,
        totalProfit: deployments.reduce((sum, d) => sum + d.currentProfit, 0),
        totalTrades: deployments.reduce((sum, d) => sum + d.totalTrades, 0),
    };
};

/**
 * Hook to get bot-specific deployments
 */
export const useBotDeployments = (botId: string) => {
    const [deployments, setDeployments] = useState<BotDeploymentMetadata[]>([]);

    useEffect(() => {
        const service = getBotDeploymentService();

        // Get initial deployments
        setDeployments(service.getBotDeployments(botId));

        // Subscribe to updates
        const subscription = service.getDeploymentUpdates$().subscribe((updated: BotDeploymentMetadata) => {
            if (updated.botId === botId) {
                setDeployments(service.getBotDeployments(botId));
            }
        });

        return () => subscription.unsubscribe();
    }, [botId]);

    return {
        deployments,
        active: deployments.filter(d => d.status === DeploymentStatus.RUNNING),
        paused: deployments.filter(d => d.status === DeploymentStatus.PAUSED),
        stopped: deployments.filter(d => d.status === DeploymentStatus.STOPPED),
    };
};

export default useDeployment;
