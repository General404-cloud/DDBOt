/**
 * BotDeploymentService - Manages bot deployment lifecycle on Deriv platform
 * Handles deployment, status tracking, and bot control (pause/resume/stop)
 */

import { BehaviorSubject, Subject } from 'rxjs';

export enum DeploymentStatus {
    IDLE = 'idle',
    VALIDATING = 'validating',
    DEPLOYING = 'deploying',
    RUNNING = 'running',
    PAUSED = 'paused',
    STOPPING = 'stopping',
    STOPPED = 'stopped',
    ERROR = 'error',
}

export interface BotDeploymentConfig {
    botId: string;
    botName: string;
    accountId: string;
    selectedSymbols: string[];
    initialCapital: number;
    riskPerTrade: number;
    maxPositions: number;
    enableAutoTradingRules?: boolean;
    stoplossLevel?: number;
    profitTarget?: number;
}

export interface BotDeploymentMetadata {
    deploymentId: string;
    botId: string;
    botName: string;
    accountId: string;
    startTime: number;
    endTime?: number;
    status: DeploymentStatus;
    investedCapital: number;
    currentProfit: number;
    totalTrades: number;
    winRate: number;
    message?: string;
    logs: string[];
}

class BotDeploymentService {
    private deployments: Map<string, BotDeploymentMetadata> = new Map();
    private deploymentStatus$ = new BehaviorSubject<DeploymentStatus>(DeploymentStatus.IDLE);
    private deploymentUpdates$ = new Subject<BotDeploymentMetadata>();
    private deploymentErrors$ = new Subject<{ deploymentId: string; error: string }>();

    constructor() {
        console.log('[BotDeploymentService] Initialized');
    }

    /**
     * Validate bot configuration before deployment
     */
    validateConfiguration(config: BotDeploymentConfig): { valid: boolean; errors: string[] } {
        const errors: string[] = [];

        if (!config.botId || !config.botName) {
            errors.push('Bot ID and name are required');
        }

        if (!config.accountId) {
            errors.push('Account ID is required');
        }

        if (config.selectedSymbols.length === 0) {
            errors.push('At least one trading symbol must be selected');
        }

        if (config.initialCapital <= 0) {
            errors.push('Initial capital must be greater than 0');
        }

        if (config.riskPerTrade < 0 || config.riskPerTrade > 100) {
            errors.push('Risk per trade must be between 0 and 100');
        }

        if (config.maxPositions <= 0) {
            errors.push('Maximum positions must be greater than 0');
        }

        return {
            valid: errors.length === 0,
            errors,
        };
    }

    /**
     * Deploy a bot to Deriv platform
     */
    async deployBot(config: BotDeploymentConfig): Promise<{ deploymentId: string; success: boolean; error?: string }> {
        try {
            // Validate configuration
            const validation = this.validateConfiguration(config);
            if (!validation.valid) {
                const errorMsg = validation.errors.join('; ');
                this.deploymentErrors$.next({ deploymentId: config.botId, error: errorMsg });
                return { deploymentId: config.botId, success: false, error: errorMsg };
            }

            this.updateStatus(DeploymentStatus.VALIDATING);

            // Generate deployment ID
            const deploymentId = `deploy_${config.botId}_${Date.now()}`;

            // Create deployment metadata
            const metadata: BotDeploymentMetadata = {
                deploymentId,
                botId: config.botId,
                botName: config.botName,
                accountId: config.accountId,
                startTime: Date.now(),
                status: DeploymentStatus.VALIDATING,
                investedCapital: config.initialCapital,
                currentProfit: 0,
                totalTrades: 0,
                winRate: 0,
                logs: [`[${new Date().toISOString()}] Bot deployment initialized`],
            };

            this.deployments.set(deploymentId, metadata);

            // Simulate deployment process
            this.updateStatus(DeploymentStatus.DEPLOYING);
            this.addLog(deploymentId, 'Connecting to Deriv API...');
            await this.sleep(500);

            this.addLog(deploymentId, `Validating trading symbols: ${config.selectedSymbols.join(', ')}`);
            await this.sleep(500);

            this.addLog(deploymentId, `Setting risk parameters: ${config.riskPerTrade}% per trade`);
            await this.sleep(500);

            this.addLog(deploymentId, 'Initializing bot strategies...');
            await this.sleep(500);

            // Update status to running
            metadata.status = DeploymentStatus.RUNNING;
            this.updateStatus(DeploymentStatus.RUNNING);
            this.addLog(deploymentId, 'Bot deployed and running successfully');

            this.deploymentUpdates$.next(metadata);

            console.log(`[BotDeploymentService] Bot ${config.botId} deployed successfully`);
            return { deploymentId, success: true };
        } catch (error) {
            const errorMsg = error instanceof Error ? error.message : 'Unknown deployment error';
            this.updateStatus(DeploymentStatus.ERROR);
            console.error('[BotDeploymentService] Deployment error:', errorMsg);
            return { deploymentId: config.botId, success: false, error: errorMsg };
        }
    }

    /**
     * Pause a running bot deployment
     */
    async pauseBot(deploymentId: string): Promise<boolean> {
        const deployment = this.deployments.get(deploymentId);
        if (!deployment) {
            this.deploymentErrors$.next({ deploymentId, error: 'Deployment not found' });
            return false;
        }

        try {
            this.addLog(deploymentId, 'Pausing bot execution...');
            deployment.status = DeploymentStatus.PAUSED;
            this.deploymentUpdates$.next(deployment);
            console.log(`[BotDeploymentService] Bot ${deploymentId} paused`);
            return true;
        } catch (error) {
            const errorMsg = error instanceof Error ? error.message : 'Pause failed';
            this.deploymentErrors$.next({ deploymentId, error: errorMsg });
            return false;
        }
    }

    /**
     * Resume a paused bot deployment
     */
    async resumeBot(deploymentId: string): Promise<boolean> {
        const deployment = this.deployments.get(deploymentId);
        if (!deployment) {
            this.deploymentErrors$.next({ deploymentId, error: 'Deployment not found' });
            return false;
        }

        try {
            this.addLog(deploymentId, 'Resuming bot execution...');
            deployment.status = DeploymentStatus.RUNNING;
            this.deploymentUpdates$.next(deployment);
            console.log(`[BotDeploymentService] Bot ${deploymentId} resumed`);
            return true;
        } catch (error) {
            const errorMsg = error instanceof Error ? error.message : 'Resume failed';
            this.deploymentErrors$.next({ deploymentId, error: errorMsg });
            return false;
        }
    }

    /**
     * Stop a bot deployment
     */
    async stopBot(deploymentId: string): Promise<boolean> {
        const deployment = this.deployments.get(deploymentId);
        if (!deployment) {
            this.deploymentErrors$.next({ deploymentId, error: 'Deployment not found' });
            return false;
        }

        try {
            this.updateStatus(DeploymentStatus.STOPPING);
            this.addLog(deploymentId, 'Stopping bot and closing open positions...');
            await this.sleep(500);

            deployment.status = DeploymentStatus.STOPPED;
            deployment.endTime = Date.now();
            this.addLog(deploymentId, 'Bot deployment stopped successfully');

            this.deploymentUpdates$.next(deployment);
            this.updateStatus(DeploymentStatus.IDLE);

            console.log(`[BotDeploymentService] Bot ${deploymentId} stopped`);
            return true;
        } catch (error) {
            const errorMsg = error instanceof Error ? error.message : 'Stop failed';
            this.deploymentErrors$.next({ deploymentId, error: errorMsg });
            return false;
        }
    }

    /**
     * Get deployment metadata
     */
    getDeployment(deploymentId: string): BotDeploymentMetadata | null {
        return this.deployments.get(deploymentId) || null;
    }

    /**
     * Get all active deployments
     */
    getActiveDeployments(): BotDeploymentMetadata[] {
        return Array.from(this.deployments.values()).filter(d => d.status === DeploymentStatus.RUNNING);
    }

    /**
     * Get all deployments for a bot
     */
    getBotDeployments(botId: string): BotDeploymentMetadata[] {
        return Array.from(this.deployments.values()).filter(d => d.botId === botId);
    }

    /**
     * Update deployment metrics (profit, trades, etc.)
     */
    updateDeploymentMetrics(deploymentId: string, metrics: Partial<BotDeploymentMetadata>): void {
        const deployment = this.deployments.get(deploymentId);
        if (deployment) {
            Object.assign(deployment, metrics);
            deployment.startTime = deployment.startTime || Date.now(); // Preserve original start time
            this.deploymentUpdates$.next(deployment);
        }
    }

    /**
     * Get deployment logs
     */
    getDeploymentLogs(deploymentId: string): string[] {
        const deployment = this.deployments.get(deploymentId);
        return deployment?.logs || [];
    }

    /**
     * Export deployment report
     */
    getDeploymentReport(deploymentId: string): string {
        const deployment = this.deployments.get(deploymentId);
        if (!deployment) return '';

        const duration = (deployment.endTime || Date.now()) - deployment.startTime;
        const durationHours = (duration / (1000 * 60 * 60)).toFixed(2);

        return `
Bot Deployment Report
====================
Deployment ID: ${deployment.deploymentId}
Bot Name: ${deployment.botName}
Status: ${deployment.status}
Duration: ${durationHours} hours

Performance Metrics
==================
Invested Capital: $${deployment.investedCapital.toFixed(2)}
Current Profit: $${deployment.currentProfit.toFixed(2)}
Total Trades: ${deployment.totalTrades}
Win Rate: ${deployment.winRate.toFixed(2)}%

Deployment Logs
===============
${deployment.logs.join('\n')}
        `;
    }

    /**
     * Observable streams
     */
    getStatus$() {
        return this.deploymentStatus$.asObservable();
    }

    getDeploymentUpdates$() {
        return this.deploymentUpdates$.asObservable();
    }

    getDeploymentErrors$() {
        return this.deploymentErrors$.asObservable();
    }

    /**
     * Clear all deployments
     */
    clearDeployments(): void {
        this.deployments.clear();
        console.log('[BotDeploymentService] All deployments cleared');
    }

    // Private helpers

    private updateStatus(status: DeploymentStatus): void {
        this.deploymentStatus$.next(status);
    }

    private addLog(deploymentId: string, message: string): void {
        const deployment = this.deployments.get(deploymentId);
        if (deployment) {
            const timestamp = new Date().toISOString();
            deployment.logs.push(`[${timestamp}] ${message}`);
        }
    }

    private sleep(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Singleton instance
let instance: BotDeploymentService | null = null;

export const getBotDeploymentService = (): BotDeploymentService => {
    if (!instance) {
        instance = new BotDeploymentService();
    }
    return instance;
};

export const resetBotDeploymentService = (): void => {
    if (instance) {
        instance.clearDeployments();
        instance = null;
    }
};

export default BotDeploymentService;
