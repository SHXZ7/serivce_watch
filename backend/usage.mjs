const DAY = 86_400_000;

export function normalizeUsage(input) {
  const seen = new Set();
  const rows = [];
  const quality = { duplicates: 0, renamedServices: 0, missingLatency: 0, invalidCost: 0 };

  for (const row of input) {
    const service = row.service.trim().toLowerCase();
    const key = JSON.stringify([
      row.date, service, row.region, row.requests, row.errors, row.p95_ms, row.cost_usd
    ]);
    if (seen.has(key)) {
      quality.duplicates++;
      continue;
    }
    seen.add(key);
    const validCost = Number.isFinite(row.cost_usd) && row.cost_usd >= 0;
    if (service !== row.service) quality.renamedServices++;
    if (row.p95_ms == null) quality.missingLatency++;
    if (!validCost) quality.invalidCost++;
    rows.push({ ...row, service, p95_ms: row.p95_ms ?? null, cost_usd: validCost ? row.cost_usd : null });
  }
  return { rows, quality };
}

function totals(rows) {
  let requests = 0;
  let errors = 0;
  for (const row of rows) {
    requests += row.requests;
    errors += row.errors;
  }
  return { requests, errors, rate: requests > 0 ? errors / requests : null };
}

function latencyMedian(rows) {
  const values = rows.map(row => row.p95_ms).filter(Number.isFinite).sort((a, b) => a - b);
  if (!values.length) return null;
  return (values[Math.floor((values.length - 1) / 2)] + values[Math.floor(values.length / 2)]) / 2;
}

function summarize(rows) {
  return { ...totals(rows), latency: latencyMedian(rows), observed: rows.length > 0 };
}

function dateFrom(timestamp) {
  return new Date(timestamp).toISOString().slice(0, 10);
}

function dateRange(start, end) {
  const dates = [];
  for (let timestamp = Date.parse(start); timestamp <= Date.parse(end); timestamp += DAY) {
    dates.push(dateFrom(timestamp));
  }
  return dates;
}

function comparePeriods(rows, latest, days) {
  const end = Date.parse(latest);
  const recentStart = dateFrom(end - (days - 1) * DAY);
  const previousStart = dateFrom(end - (2 * days - 1) * DAY);
  const previousEnd = dateFrom(end - days * DAY);
  const recent = rows.filter(row => row.date >= recentStart && row.date <= latest);
  const previous = rows.filter(row => row.date >= previousStart && row.date <= previousEnd);
  const complete = period => new Set(period.map(row => row.date)).size === days;
  if (!complete(recent) || !complete(previous)) return null;
  return { current: summarize(recent), previous: summarize(previous), recentStart, recentEnd: latest, previousStart, previousEnd };
}

function weeklyChange(rows, latest) {
  const comparison = comparePeriods(rows, latest, 7);
  if (comparison?.current.rate == null || comparison.previous.rate == null) return null;
  const { current, previous, ...dates } = comparison;
  return { currentRate: current.rate, previousRate: previous.rate, delta: current.rate - previous.rate, ...dates };
}

function findSignal(service, comparison) {
  if (!comparison) return null;
  const { current, previous } = comparison;
  if (current.rate !== null && previous.rate !== null &&
      current.rate - previous.rate >= 0.001 && current.rate >= previous.rate * 1.5) {
    return { service, metric: 'rate', score: (current.rate - previous.rate) / 0.001, ...comparison };
  }
  if (previous.latency > 0 && current.latency >= previous.latency * 1.2) {
    return { service, metric: 'latency', score: (current.latency / previous.latency - 1) / 0.2, ...comparison };
  }
  if (previous.requests > 0 && current.requests <= previous.requests * 0.75) {
    return { service, metric: 'requests', score: (1 - current.requests / previous.requests) / 0.25, ...comparison };
  }
  return null;
}

export function createDashboard(input) {
  const { rows, quality } = normalizeUsage(input);
  const dates = rows.map(row => row.date).sort();
  const firstDate = dates[0];
  const lastDate = dates.at(-1);
  const services = [...new Set(rows.map(row => row.service))].sort();

  return ({ service = '', from = firstDate, to = lastDate } = {}) => {
    if (service && !services.includes(service)) throw new RangeError('Unknown service.');
    const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      Number.isFinite(Date.parse(value)) && dateFrom(Date.parse(value)) === value;
    if (!validDate(from) || !validDate(to) || from < firstDate || to > lastDate || from > to) {
      throw new RangeError('Choose a date range within the dataset.');
    }

    const scope = rows.filter(row => !service || row.service === service);
    const selected = scope.filter(row => row.date >= from && row.date <= to);
    const names = service ? [service] : services;
    const breakdown = names.map(name => {
      const serviceRows = selected.filter(row => row.service === name);
      return {
        service: name,
        regions: [...new Set(serviceRows.map(row => row.region))].sort(),
        ...summarize(serviceRows),
        weekly: weeklyChange(serviceRows, to)
      };
    }).sort((a, b) => b.errors - a.errors || a.service.localeCompare(b.service));
    const largestIncrease = breakdown.filter(item => item.weekly?.delta > 0)
      .sort((a, b) => b.weekly.delta - a.weekly.delta)[0];
    const daily = dateRange(from, to).map(date => ({ date, ...summarize(selected.filter(row => row.date === date)) }));
    const brief = Object.fromEntries([['week', 7], ['day', 1]].map(([mode, days]) => {
      const comparisons = names.map(name => [name, comparePeriods(scope.filter(row => row.service === name), to, days)]);
      const signals = comparisons.map(([name, comparison]) => findSignal(name, comparison))
        .filter(Boolean).sort((a, b) => b.score - a.score || a.service.localeCompare(b.service));
      return [mode, {
        overview: comparePeriods(scope, to, days),
        comparisons: Object.fromEntries(comparisons),
        signals
      }];
    }));

    return {
      services, firstDate, lastDate, from, to, service, quality,
      totals: totals(selected), selectedLatency: latencyMedian(selected), breakdown, daily, brief,
      insight: largestIncrease ? { service: largestIncrease.service, ...largestIncrease.weekly } : null
    };
  };
}
