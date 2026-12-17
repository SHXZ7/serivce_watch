# Service Watch

A morning operations dashboard for the October 2026 service-usage take-home. See how many requests failed, find the services driving those failures, and drill into a service's daily error rate.

## Run

Requires Node.js 20.9+ and npm. From the repository root:

```sh
npm ci --prefix frontend && npm run dev
```

Open [the dashboard](http://localhost:3000). After the first install, use `npm run dev` to start both processes. Next.js serves the frontend and forwards requests to the standalone Node.js API at port 3001. Use `npm test` to run the data tests and `npm run build` to verify the frontend build.

## What the dashboard shows

- The morning brief compares the seven days ending on the selected end date with the seven before them. Switch to Since yesterday to compare the selected end date with the previous day. The chart and table use the full date range. Error rate is total failures divided by total requests.
- The chart switches between error rate, requests, and the median of recorded p95 values. The latency metric summarizes the p95 measurements supplied in the file.
- The priority list shows up to three services that crossed an alert threshold: error rate up at least 50% and 0.10 percentage points, median p95 up at least 20%, or traffic down at least 25%. Open a comparison for exact dates and counts. The table puts flagged services first, and supports search by service or region.

## API

`GET /api/usage` returns totals, daily points, a service breakdown, the weekly insight, and data-quality counts. It accepts optional `service`, `from`, and `to` parameters.

`GET /api/usage?service=search&from=2026-10-17&to=2026-10-30`

## Data handling

The [take-home dataset](https://hiring.id8devhub.com/datasets/service-usage.json) is included unchanged in `backend/data`. The API standardizes one service name (`Payments-API`), removes one duplicate, and leaves two missing latency values unknown. It treats the negative cost as unknown because the source gives no indication whether it's a credit. All three rows with missing or questionable fields still count toward traffic and errors. The cleaned dataset contains 240 rows across eight services.

## What I'd change next

I'd work with service owners to add service-specific alert thresholds and minimum traffic requirements. A weekly increase is a useful prompt to investigate, but teams need those baselines to decide when to escalate.
