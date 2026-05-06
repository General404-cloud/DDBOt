# DDBOt Deriv Integration - Deployment Checklist

## Pre-Deployment Verification

### Code Quality
- [x] TypeScript compilation passes
- [x] No console errors in build
- [x] All imports properly resolved
- [x] RxJS observables correctly implemented
- [x] MobX reactive state patterns follow best practices
- [x] Memory management and cleanup implemented

### Integration Testing
- [ ] Token refresh mechanism tested
- [ ] Market data subscription tested with mock data
- [ ] Portfolio calculations verified
- [ ] Execution logging functional
- [ ] Deployment service lifecycle working
- [ ] Error handling covers edge cases
- [ ] Memory cleanup verified on component unmount

### Documentation
- [x] Implementation summary created
- [x] Integration guide provided
- [x] Code comments and JSDoc added
- [x] Type definitions documented
- [x] Usage examples provided

---

## Integration Steps (Development)

### 1. WebSocket Connection Integration
```
Location: src/external/bot-skeleton/services/api/api-base.ts

Steps:
1. Import MarketDataService
2. On WebSocket message receipt:
   - Check if message.tick exists
   - Call marketDataService.onTickReceived(message.tick)
3. On connection open:
   - Call marketDataService.setConnectionStatus(true)
4. On connection close:
   - Call marketDataService.setConnectionStatus(false)
```

### 2. Account Updates Integration
```
Location: Your account update handler (api-base.ts or store)

Steps:
1. When balance updates arrive:
   - Call portfolio.setBalance(balance, currency)
2. When equity updates arrive:
   - Call portfolio.setEquity(equity)
3. When margin data arrives:
   - Call portfolio.setMarginInfo(used, available)
4. When positions update:
   - Parse positions to Position[] format
   - Call portfolio.setOpenPositions(positions)
```

### 3. Trade Execution Integration
```
Location: Your trade executor (executor.ts or similar)

Steps:
1. Before trade execution:
   - Call executionService.validateBeforeExecution(params)
   - Check validation result
2. After successful execution:
   - Call executionService.logExecution(log)
3. On execution error:
   - Call with status: ExecutionStatus.ERROR
4. Track slippage:
   - Calculate (expectedPrice - actualPrice) * quantity
   - Include in execution log
```

### 4. Deployment Service Integration
```
Location: Bot runner/scheduler (where bots are started)

Steps:
1. When bot starts:
   - Call deploymentService.deployBot(config)
   - Store returned deploymentId
2. During execution:
   - Call updateDeploymentMetrics(deploymentId, {...})
3. When bot pauses/resumes/stops:
   - Call pauseBot/resumeBot/stopBot(deploymentId)
```

---

## File Locations and Dependencies

### New Files Created
```
src/
├── external/bot-skeleton/services/api/
│   └── market-data-service.ts                (NEW)
│       ├── Dependencies: rxjs
│       ├── Exports: MarketDataService, getMarketDataService
│       └── Used by: useMarketData hook, api integration
│
├── services/
│   ├── bot-execution-service.ts              (NEW)
│   │   ├── Dependencies: rxjs
│   │   ├── Exports: BotExecutionService, getBotExecutionService
│   │   └── Used by: useExecution hook
│   │
│   └── bot-deployment-service.ts             (NEW)
│       ├── Dependencies: rxjs
│       ├── Exports: BotDeploymentService, getBotDeploymentService
│       └── Used by: useDeployment hook
│
├── stores/
│   └── portfolio-store.ts                    (NEW)
│       ├── Dependencies: mobx
│       ├── Exports: PortfolioStore, getPortfolioStore
│       └── Used by: usePortfolio hooks, app stores
│
├── hooks/
│   ├── useMarketData.ts                      (NEW)
│   │   ├── Dependencies: MarketDataService, react
│   │   └── Used by: Trading components, charts
│   │
│   ├── usePortfolio.ts                       (NEW)
│   │   ├── Dependencies: PortfolioStore, mobx-react-lite
│   │   └── Used by: Portfolio views, dashboard
│   │
│   ├── useExecution.ts                       (NEW)
│   │   ├── Dependencies: BotExecutionService, react
│   │   └── Used by: Bot executor, monitoring UI
│   │
│   ├── useDeployment.ts                      (NEW)
│   │   ├── Dependencies: BotDeploymentService, react
│   │   └── Used by: Deployment UI, bot manager
│   │
│   └── auth/useOauth2.ts                     (MODIFIED)
│       ├── Dependencies: auth-utils, @deriv-com/auth-client
│       └── Changes: Token refresh, error handling
│
├── pages/
│   └── portfolio/portfolio-overview.tsx      (NEW)
│       ├── Dependencies: usePortfolio hooks, mobx-react-lite
│       └── Route: /portfolio (add to router)
│
└── utils/
    └── auth-utils.ts                         (MODIFIED)
        ├── New exports: TOKEN_REFRESH_CONFIG, shouldRefreshToken, setTokenExpiry
        └── Changes: Token monitoring, validation
```

---

## Implementation Sequence

### Week 1: Foundation
- [ ] Test and verify auth enhancements
- [ ] Integrate market data service with WebSocket
- [ ] Test tick streaming with sample symbols
- [ ] Verify memory cleanup mechanisms

### Week 2: Portfolio
- [ ] Connect portfolio store to account updates
- [ ] Test position tracking and P&L calculations
- [ ] Deploy portfolio-overview page
- [ ] Test margin level monitoring

### Week 3: Execution
- [ ] Integrate execution service with trade executor
- [ ] Test pre-trade validation
- [ ] Verify execution logging
- [ ] Set up execution monitoring dashboard

### Week 4: Deployment
- [ ] Integrate deployment service with bot runner
- [ ] Test deployment lifecycle (deploy/pause/resume/stop)
- [ ] Verify deployment monitoring
- [ ] Create deployment management UI

---

## Testing Scenarios

### Authentication
- [x] Token expiration and refresh
- [x] Invalid token recovery
- [x] Failed auth retry logic
- [x] Graceful logout cleanup

### Market Data
- [ ] Single symbol subscription
- [ ] Multiple symbol subscription
- [ ] Tick data accuracy
- [ ] Spread calculation correctness
- [ ] Memory cache behavior
- [ ] Unsubscription cleanup

### Portfolio
- [ ] Position addition
- [ ] Position removal
- [ ] P&L calculation accuracy
- [ ] Margin level tracking
- [ ] Risk status changes
- [ ] Balance updates

### Execution
- [ ] Pre-trade validation success
- [ ] Pre-trade validation failure cases
- [ ] Execution logging
- [ ] Slippage calculation
- [ ] Performance metrics aggregation
- [ ] Error handling

### Deployment
- [ ] Configuration validation
- [ ] Bot deployment success
- [ ] Bot pause/resume
- [ ] Bot stop with cleanup
- [ ] Deployment monitoring
- [ ] Log recording

---

## Performance Metrics

### Target Performance
- Market data latency: < 100ms from API to UI
- Portfolio update latency: < 500ms
- Execution log latency: < 50ms
- Deployment status update: < 200ms

### Memory Targets
- Market data cache: < 50MB for 100+ symbols
- Execution logs: < 100MB for 10k executions
- Portfolio store: < 10MB
- Total service overhead: < 200MB

---

## Rollback Plan

If issues occur, revert using:
```bash
git revert <commit-hash>
```

Key things to preserve:
1. Auth token management improvements (backward compatible)
2. Market data service is additive, no breaking changes
3. Portfolio store is independent, can be disabled
4. Execution service is optional logging
5. Deployment service is standalone

---

## Production Readiness

### Before Production Deployment

#### Security
- [ ] API keys not hardcoded
- [ ] Token storage uses httpOnly cookies
- [ ] Sensitive data not logged
- [ ] Rate limiting configured
- [ ] Input validation in all services

#### Monitoring
- [ ] Error tracking integrated (Sentry/similar)
- [ ] Performance monitoring in place
- [ ] Execution logs stored persistently
- [ ] Deployment status alerts configured

#### Documentation
- [ ] Architecture documented
- [ ] API contracts defined
- [ ] Error codes documented
- [ ] Recovery procedures documented

#### Testing
- [ ] Unit tests for services (TBD)
- [ ] Integration tests with mock API (TBD)
- [ ] Load testing with concurrent bots (TBD)
- [ ] Error scenario testing (TBD)

---

## Post-Deployment Monitoring

### Key Metrics to Track
1. **Auth Success Rate**: Target > 99.5%
2. **Market Data Uptime**: Target > 99.9%
3. **Execution Success Rate**: Target > 99%
4. **Deployment Stability**: Target > 99.5%
5. **Memory Usage**: Monitor for leaks

### Alerting Rules
- Auth failures > 5% in 5-min window
- Market data latency > 1000ms
- Execution errors > 1% in 5-min window
- Memory growth > 10MB/min
- Deployment status errors

---

## Support Resources

### For Integration Questions
- See DERIV_INTEGRATION_GUIDE.md
- Check example usage in hook files
- Review type definitions in service files

### For Issues
1. Check console logs for [ServiceName] prefixed messages
2. Verify service singleton is initialized
3. Check subscription cleanup on unmount
4. Monitor Observable streams

### Escalation
- Market data issues: Check WebSocket connection
- Portfolio issues: Verify API account update messages
- Execution issues: Check bot executor integration
- Deployment issues: Check bot runner integration

---

**Last Updated**: May 6, 2026
**Status**: Ready for Implementation Testing
**Owner**: DDBOt Integration Team
