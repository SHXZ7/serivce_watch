# Service Watch

A morning operations dashboard for the October 2026 service-usage take-home. See how many requests failed, find the services driving those failures, and drill into a service's daily error rate.

## Run

Requires Node.js 20.9+ and npm. From the repository root:

```sh
npm ci --prefix frontend && npm run dev
```

Open [the dashboard](http://localhost:3000). After the first install, use `npm run dev` to start both processes. Next.js serves the frontend and forwards requests to the standalone Node.js API at port 3001. Use `npm test` to run the two data tests and `npm run build` to verify the frontend build.

## What the dashboard shows

- Request volume, failed requests, and error rate for the selected service and inclusive date range. Choose custom dates or the latest 7, 14, or 30 days. Error rate uses total failures divided by total requests, so low-volume days do not receive the same weight as peak days.
- A service breakdown ordered by failed requests, with search by service or region. Select a service name to inspect it.
- The largest rise in error rate over the final seven days compared with the preceding seven days in the selected range. Both weeks need seven observed dates and nonzero traffic. The alert describes a change in the sample and does not use an incident threshold.

## API

`GET /api/usage` returns totals, daily points, a service breakdown, the weekly insight, and data-quality counts. It accepts optional `service`, `from`, and `to` parameters.

`GET /api/usage?service=search&from=2026-10-17&to=2026-10-30`

## Data handling

The [take-home dataset](https://hiring.id8devhub.com/datasets/service-usage.json) is included unchanged in `backend/data`. The API standardizes one service name (`Payments-API`), removes one duplicate, and leaves two missing latency values unknown. It treats the negative cost as unknown because the source gives no indication whether it's a credit. All three rows with missing or questionable fields still count toward traffic and errors. The cleaned dataset contains 240 rows across eight services. Latency and cost are outside the dashboard's three headline metrics.

## What I'd change next

I'd work with service owners to add service-specific alert thresholds and minimum traffic requirements. A weekly increase is a useful prompt to investigate, but teams need those baselines to decide when to escalate.
