# CanteenStat — Smart College Canteen Billing & Analytics

CanteenStat is a multi-tenant SaaS billing, daily waste tracking, and statistical demand forecasting platform built for college canteens.

## Core Daily Workflow
1. **Start Day**: Morning production quantities are entered for **Daily** (freshly prepared) items alongside demand-based suggestions. **Stock** (packaged/carry-forward) items carry forward automatically.
2. **POS Billing**: Fast touch-friendly POS grid deducts inventory on every bill, blocks overselling, and records `soldOutAt` timestamps when a Daily item reaches `0`.
3. **Close Day**: Computes `waste = produced - sold` for every Daily item, logs `waste_records`, clears Daily items from the next day's menu, carries forward Stock items, locks the day (with Reopen Day undo support), and triggers statistical analysis.
4. **R Analytics & Forecasting**: Descriptive statistics (mean, median, mode, variance, SD), Pearson correlation matrix, weekday waste patterns, **censored-demand-aware** forecasts for Daily items, and stock-out days + reorder quantities for Stock items.

## Local Development
```bash
npm install
npm run dev
```

## Deploying the R Plumber Service
```bash
cd r-analytics
docker build -t canteenstat-r .
docker run -p 8000:8000 canteenstat-r
```
Set `R_ANALYTICS_URL=http://localhost:8000` (or your Render/Railway URL) in your environment. If the R service is unreachable, the app continues working seamlessly and indicates `"Analytics updating"`.

## Tests
```bash
npx --yes tsx --test src/lib/canteen-math.test.ts
npx --yes tsx --test firestore.rules.test.ts
```
