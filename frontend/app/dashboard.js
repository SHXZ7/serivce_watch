'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const number = new Intl.NumberFormat('en-US');
const dateFormatter = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const dateLabel = date => dateFormatter.format(new Date(`${date}T00:00:00Z`));
const percent = rate => rate === null ? '—' : `${(rate * 100).toFixed(2)}%`;
const points = delta => `${delta > 0 ? '+' : ''}${(delta * 100).toFixed(2)} pp`;
const DAYS = [7, 14, 30];

function Trend({ daily }) {
  const peak = Math.max(0, ...daily.map(day => day.rate ?? 0));
  const ceiling = Math.max(1, Math.ceil(peak * 100));
  const tickIndexes = new Set([0, Math.floor(daily.length / 2), daily.length - 1]);
  const coordinates = daily.map((day, index) => ({
    x: (index + 0.5) * 1000 / daily.length,
    y: day.rate === null ? null : 160 - day.rate * 16000 / ceiling
  }));
  const path = coordinates.map(({ x, y }, index) =>
    y === null ? '' : `${coordinates[index - 1]?.y != null ? 'L' : 'M'}${x},${y}`
  ).join(' ');

  return (
    <section className="panel trend" aria-labelledby="trend-title">
      <div className="panel-header">
        <div><h2 id="trend-title">Daily error rate</h2><p>Failed requests as a share of daily traffic</p></div>
        <span className="panel-meta">{daily.length} {daily.length === 1 ? 'day' : 'days'}</span>
      </div>
      <div className="chart">
        <div className="axis" aria-hidden="true">
          <span>{ceiling}%</span><span>{ceiling / 2}%</span><span>0%</span>
        </div>
        <div className="plot">
          <div className="grid-lines" aria-hidden="true"><i /><i /><i /></div>
          <svg className="trend-line" viewBox="0 0 1000 160" preserveAspectRatio="none" aria-hidden="true">
            <path d={path} vectorEffect="non-scaling-stroke" />
          </svg>
          <div className="days">
            {daily.map((day, index) => (
              <div className="day" key={day.date}>
                <button
                  className="day-target"
                  type="button"
                  style={{ '--point': `${(day.rate ?? 0) * 10000 / ceiling}%` }}
                  aria-label={`${dateLabel(day.date)}: ${day.rate === null ? 'no request data' : percent(day.rate)}`}
                >
                  {day.rate !== null && <span className="point" data-single={daily.length === 1} />}
                  <span className="tooltip" aria-hidden="true">{dateLabel(day.date)} · {percent(day.rate)}</span>
                </button>
                {tickIndexes.has(index) && <span className="tick">{dateLabel(day.date)}</span>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [range, setRange] = useState({ from: '', to: '' });
  const [search, setSearch] = useState('');
  const [pending, setPending] = useState(true);
  const [error, setError] = useState('');
  const request = useRef(null);

  const load = useCallback(async (filters = {}) => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError('');
    try {
      const response = await fetch(`/api/usage?${new URLSearchParams(filters)}`, { signal: controller.signal });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || 'The usage API did not respond. Try again.');
      }
      const result = await response.json();
      setData(result);
      setRange({ from: result.from, to: result.to });
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure.message);
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }, []);

  useEffect(() => {
    load();
    return () => request.current?.abort();
  }, [load]);

  function selectService(service) {
    setSearch('');
    load({ service, from: data.from, to: data.to });
  }

  function selectWindow(days) {
    const start = new Date(`${data.lastDate}T00:00:00Z`);
    start.setUTCDate(start.getUTCDate() - days + 1);
    const from = start.toISOString().slice(0, 10);
    load({ service: data.service, from: from < data.firstDate ? data.firstDate : from, to: data.lastDate });
  }

  const insight = data?.insight;
  const breakdown = data?.breakdown.filter(item =>
    `${item.service} ${item.regions.join(' ')}`.includes(search.trim().toLowerCase())
  );

  return (
    <>
      <header className="masthead">
        <div className="masthead-inner">
          <a className="brand" href="/"><span className="brand-icon" aria-hidden="true" />Service Watch</a>
          {data && <span className="masthead-label">{dateLabel(data.from)} – {dateLabel(data.to)}, {data.to.slice(0, 4)} <span aria-hidden="true">·</span> {data.service || `${data.services.length} services`}</span>}
        </div>
      </header>
      <main className="shell">
        <section className="brief" aria-labelledby="brief-title">
          <div>
            <h1 id="brief-title">The morning brief.</h1>
            {insight && (
              <div className="insight">
                <h2>{insight.service} error rate rose <strong>{points(insight.delta)}</strong></h2>
                <p>{percent(insight.previousRate)} on {dateLabel(insight.previousStart)}–{dateLabel(insight.previousEnd)} → {percent(insight.currentRate)} on {dateLabel(insight.recentStart)}–{dateLabel(insight.recentEnd)}</p>
                {!data.service && <button className="insight-action" disabled={pending} onClick={() => selectService(insight.service)}>Inspect {insight.service} <span aria-hidden="true">↗</span></button>}
              </div>
            )}
            {data && !insight && <p className="brief-note">
              {data.daily.length < 14 ? 'Select at least 14 days to compare two weeks.' : 'No weekly increase flagged for this selection.'}
            </p>}
          </div>
          {data && <aside className="method">
            <h2>Weekly comparison</h2>
            <p>Compares the last 7 days in view with the previous 7. Each week needs traffic and all seven dates.</p>
          </aside>}
        </section>

        {pending && <p role="status" className={data ? 'sr-only' : 'state'}>Loading usage data…</p>}
        {error && <div className="state error" role="alert">{error}{!data && <button onClick={() => load()}>Try again</button>}</div>}
        {data && (
          <>
            <section className="metrics" aria-label="Selected period totals">
              <article><h2>Error rate</h2><p>{percent(data.totals.rate)}</p></article>
              <article><h2>Failed requests</h2><p>{number.format(data.totals.errors)}</p></article>
              <article><h2>Total requests</h2><p>{number.format(data.totals.requests)}</p></article>
            </section>

            <form className="filters" onSubmit={event => {
              event.preventDefault();
              load({ service: data.service, ...range });
            }}>
              <div className="field service-field">
                <label htmlFor="service">Service</label>
                <select id="service" value={data.service} disabled={pending} onChange={event => selectService(event.target.value)}>
                  <option value="">All services</option>
                  {data.services.map(service => <option key={service}>{service}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="from">From</label>
                <input id="from" type="date" required disabled={pending} min={data.firstDate} max={range.to || data.lastDate} value={range.from} onChange={event => setRange({ ...range, from: event.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="to">To</label>
                <input id="to" type="date" required disabled={pending} min={range.from || data.firstDate} max={data.lastDate} value={range.to} onChange={event => setRange({ ...range, to: event.target.value })} />
              </div>
              <button className="primary" disabled={pending}>Apply dates</button>
              <div className="quick-range" role="group" aria-label="Latest days">
                {DAYS.map(days => <button key={days} type="button" aria-pressed={data.to === data.lastDate && data.daily.length === days} disabled={pending} onClick={() => selectWindow(days)}>{days}d</button>)}
              </div>
            </form>

            <Trend daily={data.daily} />

            <section className="panel services" aria-labelledby="services-title">
              <div className="panel-header">
                <div><h2 id="services-title">Service breakdown</h2><p>Ordered by failed requests</p></div>
                <input className="search" type="search" aria-label="Search services or regions" placeholder="Search service or region" value={search} onChange={event => setSearch(event.target.value)} />
              </div>
              <div className="table-scroll" tabIndex={0} role="region" aria-label="Service metrics table">
                <table>
                  <thead><tr><th scope="col">Service</th><th scope="col">Region</th><th scope="col">Requests</th><th scope="col">Failures</th><th scope="col">Error rate</th><th scope="col">Weekly change</th></tr></thead>
                  <tbody>
                    {breakdown.map(item => <tr key={item.service}>
                      <th scope="row">{data.service ? item.service : <button className="service-link" disabled={pending} onClick={() => selectService(item.service)}>{item.service}</button>}</th>
                      <td>{item.regions.join(', ') || '—'}</td>
                      <td>{number.format(item.requests)}</td>
                      <td>{number.format(item.errors)}</td>
                      <td>{percent(item.rate)}</td>
                      <td className={item.weekly?.delta > 0 ? 'up' : item.weekly?.delta < 0 ? 'down' : ''}>{item.weekly ? points(item.weekly.delta) : '—'}</td>
                    </tr>)}
                    {!breakdown.length && <tr><td className="empty" colSpan={6}>No matching services.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>

            <details className="quality">
              <summary>Data quality notes</summary>
              <ul>
                <li>{data.quality.duplicates} duplicate row removed and {data.quality.renamedServices} service name standardized.</li>
                <li>{data.quality.missingLatency} missing latency values kept as unknown.</li>
                <li>{data.quality.invalidCost} negative cost flagged as unknown.</li>
              </ul>
            </details>
          </>
        )}
      </main>
    </>
  );
}
