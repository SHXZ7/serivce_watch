# Service Watch

Eight services, 30 days of data, and ten minutes to decide what to investigate. The morning brief puts the biggest change up front.

[Open the live dashboard](https://serivce-watch.szee8699.workers.dev)

## Run it

You need **Node.js 20.9+** and npm. From the repo root, run:

```sh
npm start
```

This installs the locked frontend dependencies and starts both the Next.js frontend and the Node.js API. Open [Service Watch](http://localhost:3000). Press **Ctrl+C** to stop both. On later runs, `npm run dev` skips the install.

## Try it in 30 seconds

1. Open **This week**. Start with `search`, whose error rate rose from **0.84% to 2.70%**.
2. Switch to **Since yesterday**. The brief now flags `payments-api`, up from **0.32% to 0.50%**.
3. Pick a service and open **View comparison** to see the dates and counts behind the alert. Use the calendar, chart switches, or the table search to dig in.

The brief compares periods ending on the selected end date. The chart and table use the full selected date range. Error rate is total failures divided by total requests. Response time is the median of the p95 readings supplied in the file.

## What I did with the data

I kept the [supplied JSON](https://hiring.id8devhub.com/datasets/service-usage.json) unchanged in `backend/data`. The API removes one duplicate and standardizes `Payments-API` to `payments-api`. It treats two missing latency readings and one negative cost as unknown and still counts the requests and failures from those rows. That leaves **240 rows across eight services**.

An alert fires when error rate rises by at least **50% and 0.10 percentage points**, median p95 rises by at least **20%**, or requests fall by at least **25%**. The comparison requires data for each day in both periods.

## Check it

After setup, run:

```sh
npm run check
```

This runs three data tests and builds the frontend. The tests cover cleanup, inclusive date filtering, error-rate math, and comparisons with missing latency data. I also recalculated totals against the original JSON and checked the filters and alerts in the browser.

## Where things live

- `frontend/` contains the Next.js dashboard.
- `backend/` contains the Node.js API, data cleanup, calculations, and tests.
- The API runs on port **3001**. Try [the filtered search response](http://localhost:3000/api/usage?service=search&from=2026-10-17&to=2026-10-30) through the frontend.

## One thing I’d change

I’d set alert thresholds with each service owner. The same error rate can be routine for one service and worth investigating for another.

## Deploy on Vercel

Import this repository and set **Root Directory** to `frontend`, with the **Next.js** framework preset. Enable **Include source files outside of the Root Directory in the Build Step** so the API can import the backend calculations and dataset.

Use the default install command, `npm run build` as the build command, and the default output directory. Leave `USAGE_API_ORIGIN` unset. Vercel deploys the dashboard and `/api/usage` together. Locally, `npm start` still starts the separate frontend and backend servers.

## Deploy on Cloudflare Workers

Connect this repository in Workers & Pages. Set the root directory to `frontend`, the build command to `npx opennextjs-cloudflare build`, and the deploy command to `npx wrangler deploy`. OpenNext packages the Next.js page and API for Cloudflare Workers. Leave `USAGE_API_ORIGIN` unset.
