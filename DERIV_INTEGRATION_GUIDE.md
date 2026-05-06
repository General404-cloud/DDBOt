# DDBOt Deriv Integration Guide

## Quick Start

### 1. Enhanced Authentication

**Before Login:**
```typescript
import { useOauth2 } from '@/hooks/auth/useOauth2';

const LoginComponent = () => {
    const { oAuthLogout, retriggerOAuth2Login } = useOauth2({
        handleLogout: async () => {
            // Custom cleanup
        },
    });

    return (
        <button onClick={retriggerOAuth2Login}>
            {isSingleLoggingIn ? 'Logging in...' : 'Login'}
        </button>
    );
};
```

**Token Management:**
- Tokens are automatically monitored for expiration
- 5-minute refresh threshold before actual expiry
- Failed auth retries up to 3 times with 1-second delays
- Expired tokens trigger automatic re-authentication

---

### 2. Real-Time Market Data

**Subscribe to Market Data:**
```typescript
import { useMarketData } from '@/hooks/useMarketData';

const TradingPanel = () => {
    const { latestTicks, isConnected, getSnapshot } = useMarketData({
        symbols: ['EURUSD', 'GBPUSD', 'USDJPY'],
        onTickReceived: (tick) => {
            console.log(`${tick.symbol}: ${tick.quote}`);
        },
    });

    const eurusdTick = latestTicks.get('EURUSD');
    
    return (
        <div>
            {isConnected ? 'Connected' : 'Disconnected'}
            {eurusdTick && (
                <div>
                    <p>Bid: {eurusdTick.bid}</p>
                    <p>Ask: {eurusdTick.ask}</p>
                    <p>Spread: {(eurusdTick.ask - eurusdTick.bid).toFixed(5)}</p>
                </div>
            )}
        </div>
    );
};
```

**Direct Service Access:**
```typescript
import { getMarketDataService } from '@/external/bot-skeleton/services/api/market-data-service';

const service = getMarketDataService();
const tickSubject = service.subscribeTicks('EURUSD');
const latestTick = service.getLatestTick('EURUSD');
const snapshot = service.getSnapshot('EURUSD');
```

---

### 3. Portfolio Tracking

**View Portfolio Metrics:**
```typescript
import { usePortfolioMetrics, useOpenPositions } from '@/hooks/usePortfolio';

const PortfolioWidget = () => {
    const metrics = usePortfolioMetrics();
    const positions = useOpenPositions();

    return (
        <div>
            <h3>Account Balance: ${metrics.balance}</h3>
            <h3>Total P&L: ${metrics.totalPnL} ({metrics.totalPnLPercentage.toFixed(2)}%)</h3>
            <h3>Margin Level: {metrics.marginLevel.toFixed(1)}%</h3>
            <h3>Risk Status: {metrics.riskStatus}</h3>
            <h3>Open Positions: {positions.count}</h3>
        </div>
    );
};
```

**Manage Positions:**
```typescript
import { usePositionManager } from '@/hooks/usePortfolio';

const PositionManager = () => {
    const manager = usePositionManager();

    const addLongPosition = () => {
        manager.addPosition({
            contractId: 'C123',
            symbol: 'EURUSD',
            type: 'LONG',
            entryPrice: 1.0950,
            currentPrice: 1.0960,
            quantity: 1.0,
            openTime: Date.now(),
            unrealizedPnL: 100,
            unrealizedPnLPercentage: 0.95,
        });
    };

    return (
        <div>
            <button onClick={addLongPosition}>Add Position</button>
        </div>
    );
};
```

---

### 4. Bot Execution Tracking

**Log and Monitor Executions:**
```typescript
import { useExecution } from '@/hooks/useExecution';
import { ExecutionStatus } from '@/services/bot-execution-service';

const BotExecutor = () => {
    const { 
        logExecution, 
        validateExecution, 
        metrics,
        getExecutionLogs 
    } = useExecution({
        botId: 'bot_my_trader',
        onExecutionLogged: (log) => {
            console.log(`Trade ${log.action}: ${log.symbol}`);
        },
    });

    const executeTrade = async () => {
        // Validate first
        const validation = validateExecution({
            botId: 'bot_my_trader',
            symbol: 'EURUSD',
            quantity: 1.0,
            price: 1.0950,
            availableMargin: 5000,
            requiredMargin: 500,
        });

        if (!validation.valid) {
            console.error(validation.error);
            return;
        }

        // Execute trade
        logExecution({
            id: `exec_${Date.now()}`,
            timestamp: Date.now(),
            botId: 'bot_my_trader',
            symbol: 'EURUSD',
            action: 'BUY',
            quantity: 1.0,
            price: 1.0950,
            status: ExecutionStatus.FILLED,
            filledQuantity: 1.0,
            slippage: 0.0001,
        });
    };

    return (
        <div>
            <button onClick={executeTrade}>Place Trade</button>
            <p>Total Executions: {metrics.totalExecutions}</p>
            <p>Success Rate: {metrics.executionRate.toFixed(1)}%</p>
        </div>
    );
};
```

---

### 5. Bot Deployment

**Deploy a Bot:**
```typescript
import { useDeployment } from '@/hooks/useDeployment';

const BotDeployer = () => {
    const { 
        deployBot, 
        pauseBot, 
        resumeBot, 
        stopBot,
        status,
        isDeploying,
        error
    } = useDeployment({
        botId: 'bot_scalper',
        onDeploymentStatusChanged: (status) => {
            console.log(`Bot status: ${status}`);
        },
    });

    const deploy = async () => {
        const result = await deployBot({
            botId: 'bot_scalper',
            botName: 'Scalper Bot v1',
            accountId: 'ACC123456',
            selectedSymbols: ['EURUSD', 'GBPUSD'],
            initialCapital: 10000,
            riskPerTrade: 1,
            maxPositions: 3,
            stoplossLevel: 50,
            profitTarget: 150,
        });

        if (result.success) {
            console.log(`Deployed with ID: ${result.deploymentId}`);
        }
    };

    return (
        <div>
            <button onClick={deploy} disabled={isDeploying}>
                {isDeploying ? 'Deploying...' : 'Deploy Bot'}
            </button>
            {error && <p style={{ color: 'red' }}>{error}</p>}
            <p>Status: {status}</p>
        </div>
    );
};
```

**Monitor Deployment:**
```typescript
import { useDeploymentMonitor } from '@/hooks/useDeployment';

const DeploymentStatus = ({ deploymentId }) => {
    const { deployment, logs, isLoading } = useDeploymentMonitor(deploymentId);

    if (isLoading) return <p>Loading...</p>;

    return (
        <div>
            <h3>{deployment?.botName}</h3>
            <p>Status: {deployment?.status}</p>
            <p>Profit: ${deployment?.currentProfit}</p>
            <p>Trades: {deployment?.totalTrades}</p>
            <p>Win Rate: {deployment?.winRate.toFixed(2)}%</p>
            
            <h4>Logs:</h4>
            <ul>
                {logs.map((log, i) => <li key={i}>{log}</li>)}
            </ul>
        </div>
    );
};
```

---

## API Integration Points

### Connecting to Deriv WebSocket

**In api-base.ts or your API initialization:**
```typescript
import { getMarketDataService } from '@/external/bot-skeleton/services/api/market-data-service';

// When tick data arrives from WebSocket
api.onMessage().subscribe(message => {
    if (message.tick) {
        const marketDataService = getMarketDataService();
        marketDataService.onTickReceived(message.tick);
    }
});

// Connection status
api.connection.addEventListener('open', () => {
    getMarketDataService().setConnectionStatus(true);
});

api.connection.addEventListener('close', () => {
    getMarketDataService().setConnectionStatus(false);
});
```

### Connecting to Portfolio Updates

**In your position tracking code:**
```typescript
import { getPortfolioStore } from '@/hooks/usePortfolio';

// When account info updates
api.send({ get_account_status: 1 }).then(response => {
    const portfolio = getPortfolioStore();
    portfolio.setBalance(response.balance, response.currency);
    portfolio.setEquity(response.equity);
    portfolio.setMarginInfo(response.margin_used, response.margin_available);
});

// When positions update
api.send({ open_positions: 1 }).then(response => {
    const portfolio = getPortfolioStore();
    const positions = response.positions.map(pos => ({
        contractId: pos.contract_id,
        symbol: pos.symbol,
        // ... map other fields
    }));
    portfolio.setOpenPositions(positions);
});
```

### Connecting Execution Logging

**In your trade execution code:**
```typescript
import { getBotExecutionService } from '@/services/bot-execution-service';

// After placing a trade
const executionService = getBotExecutionService();

try {
    const result = await api.send({
        buy: 1,
        contract_type: 'CALL',
        amount: 10,
        symbol: 'EURUSD',
    });

    executionService.logExecution({
        id: result.buy.id,
        timestamp: Date.now(),
        botId: 'active_bot',
        symbol: 'EURUSD',
        action: 'BUY',
        quantity: result.buy.quantity,
        price: result.buy.entry_spot,
        status: ExecutionStatus.FILLED,
        filledQuantity: result.buy.quantity,
    });
} catch (error) {
    executionService.logExecution({
        id: `err_${Date.now()}`,
        timestamp: Date.now(),
        botId: 'active_bot',
        symbol: 'EURUSD',
        action: 'BUY',
        quantity: 0,
        price: 0,
        status: ExecutionStatus.ERROR,
        error: error.message,
    });
}
```

---

## Performance Optimization

### Memory Management
- Market data cache limited to 1000 ticks per symbol
- Execution logs limited to 10000 entries
- Clean up subscriptions on component unmount
- Use `destroyMarketDataService()` when closing app

### Best Practices
1. **Memoize selectors** - Use computed properties in MobX stores
2. **Unsubscribe properly** - All hooks handle cleanup automatically
3. **Batch updates** - Update portfolios in batches, not individually
4. **Limit symbols** - Subscribe only to trading symbols, not all available

---

## Troubleshooting

### Market Data Not Updating
```typescript
// Check connection status
const service = getMarketDataService();
console.log(service.getActiveSymbols()); // Should have subscribed symbols
```

### Portfolio Not Reflecting Changes
```typescript
// Verify store is being updated
const portfolio = getPortfolioStore();
console.log(portfolio.openPositions); // Should have positions
```

### Execution Logs Not Recording
```typescript
// Check if logExecution is being called
const service = getBotExecutionService();
const logs = service.getAllExecutionLogs();
console.log(logs); // Should have entries
```

---

## Resources

- **Full Implementation**: See `DERIV_INTEGRATION_SUMMARY.md`
- **Type Definitions**: Check individual service files for TypeScript interfaces
- **Examples**: Look in hooks directory for complete usage patterns

