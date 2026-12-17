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

function weeklyChange(rows, latest) {
  const end = Date.parse(latest);
  const recentStart = dateFrom(end - 6 * DAY);
  const previousStart = dateFrom(end - 13 * DAY);
  const previousEnd = dateFrom(end - 7 * DAY);
  const recent = rows.filter(row => row.date >= recentStart && row.date <= latest);
  const previous = rows.filter(row => row.date >= previousStart && row.date <= previousEnd);
  const complete = period => new Set(period.map(row => row.date)).size === 7;
  if (!complete(recent) || !complete(previous)) return null;
  const current = totals(recent);
  const baseline = totals(previous);
  if (current.rate === null || baseline.rate === null) return null;
  return {
    currentRate: current.rate, previousRate: baseline.rate, delta: current.rate - baseline.rate,
    recentStart, recentEnd: latest, previousStart, previousEnd
  };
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

    const selected = rows.filter(row => (!service || row.service === service) && row.date >= from && row.date <= to);
    const breakdown = (service ? [service] : services).map(name => {
      const serviceRows = selected.filter(row => row.service === name);
      return {
        service: name,
        regions: [...new Set(serviceRows.map(row => row.region))].sort(),
        ...totals(serviceRows),
        weekly: weeklyChange(serviceRows, to)
      };
    }).sort((a, b) => b.errors - a.errors || a.service.localeCompare(b.service));
    const largestIncrease = breakdown.filter(item => item.weekly?.delta > 0)
      .sort((a, b) => b.weekly.delta - a.weekly.delta)[0];
    const daily = dateRange(from, to).map(date => ({ date, ...totals(selected.filter(row => row.date === date)) }));

    return {
      services, firstDate, lastDate, from, to, service, quality,
      totals: totals(selected), breakdown, daily,
      insight: largestIncrease ? { service: largestIncrease.service, ...largestIncrease.weekly } : null
    };
  };
}
