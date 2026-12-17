'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const number = new Intl.NumberFormat('en-US');
const dateFormatter = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const dateLabel = date => dateFormatter.format(new Date(`${date}T00:00:00Z`));
const percent = rate => rate === null ? '—' : `${(rate * 100).toFixed(2)}%`;
const points = delta => `${delta > 0 ? '+' : ''}${(delta * 100).toFixed(2)} pp`;

function Trend({ daily }) {
  const peak = Math.max(0, ...daily.map(day => day.rate ?? 0));
  const ceiling = Math.max(1, Math.ceil(peak * 100));
  const tickIndexes = new Set([0, Math.floor((daily.length - 1) / 2), daily.length - 1]);

  return (
    <section className="panel trend" aria-labelledby="trend-title">
      <div className="panel-header">
        <div><h2 id="trend-title">Daily error rate</h2><p>Failed requests as a share of total requests each day</p></div>
      </div>
      <div className="chart">
        <div className="axis" aria-hidden="true">
          <span>{ceiling}%</span><span>{ceiling / 2}%</span><span>0%</span>
        </div>
        <div className="plot">
          <div className="grid-lines" aria-hidden="true"><i /><i /><i /></div>
          <div className="bars">
            {daily.map((day, index) => (
              <div className="day" key={day.date}>
                <button
                  className="bar-target"
                  type="button"
                  style={{ '--height': `${((day.rate ?? 0) * 100 / ceiling) * 100}%` }}
                  aria-label={`${dateLabel(day.date)}: ${day.rate === null ? 'no request data' : percent(day.rate)}`}
                >
                  <span className="bar" />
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

  const insight = data?.insight;
  const breakdown = data?.breakdown.filter(item =>
    `${item.service} ${item.regions.join(' ')}`.includes(search.trim().toLowerCase())
  );

  return (
    <>
      <header className="masthead">
        <div className="masthead-inner">
          <a className="brand" href="/"><span className="brand-icon" aria-hidden="true">▥</span>Service Watch</a>
          <span className="masthead-label">Operations dashboard</span>
        </div>
      </header>
      <main className="shell">
        <div className="page-heading">
          <h1>Service health</h1>
          {data && <p>{dateLabel(data.from)} – {dateLabel(data.to)}, {data.to.slice(0, 4)} · {data.service || `${data.services.length} services`}</p>}
        </div>

        {pending && <p role="status" className={data ? 'sr-only' : 'state'}>Loading usage data…</p>}
        {error && <div className="state error" role="alert">{error}{!data && <button onClick={() => load()}>Try again</button>}</div>}
        {data && (
          <>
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
            </form>

            {insight && (
              <section className="insight" aria-labelledby="insight-title">
                <span className="insight-icon" aria-hidden="true">↗</span>
                <div>
                  <h2 id="insight-title">{insight.service} error rate rose <strong>{points(insight.delta)}</strong></h2>
                  <p>{percent(insight.previousRate)} on {dateLabel(insight.previousStart)}–{dateLabel(insight.previousEnd)} → {percent(insight.currentRate)} on {dateLabel(insight.recentStart)}–{dateLabel(insight.recentEnd)}</p>
                </div>
                {!data.service && <button className="insight-action" disabled={pending} onClick={() => selectService(insight.service)}>Inspect service <span aria-hidden="true">→</span></button>}
              </section>
            )}

            <section className="metrics" aria-label="Selected period totals">
              <article><h2>Total requests</h2><p>{number.format(data.totals.requests)}</p></article>
              <article><h2>Failed requests</h2><p>{number.format(data.totals.errors)}</p></article>
              <article><h2>Error rate</h2><p>{percent(data.totals.rate)}</p></article>
            </section>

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
              <p className="table-note">Weekly change compares the final 7 days with the previous 7. Both weeks must have data for the service.</p>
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
