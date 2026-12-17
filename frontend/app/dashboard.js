'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { DateFilters, ServiceFilter } from './filters';
import HelpHint from './help-hint';

const number = new Intl.NumberFormat('en-US');
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const dateFormatter = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const dateLabel = date => dateFormatter.format(new Date(`${date}T00:00:00Z`));
const percent = rate => rate === null ? '—' : `${(rate * 100).toFixed(2)}%`;
const points = delta => `${delta > 0 ? '+' : ''}${(delta * 100).toFixed(2)} pp`;
const METRICS = {
  rate: {
    label: 'Errors', name: 'Error rate', axis: value => `${value}%`,
    format: percent, scale: 100, status: 'Rising errors',
    help: 'The share of requests that failed. A 1% error rate means about 1 out of 100 requests failed.'
  },
  latency: {
    label: 'Response time', name: 'Response time', axis: value => `${compact.format(value)} ms`,
    format: value => value == null ? '—' : `${number.format(value)} ms`, scale: 1, status: 'Slower',
    help: 'A p95 of 200 ms means 95% of requests finished within 200 ms for that reading. We show the middle of the reported p95 readings.'
  },
  requests: {
    label: 'Requests', name: 'Requests', axis: value => compact.format(value),
    format: value => value == null ? '—' : number.format(value), scale: 1, status: 'Traffic drop',
    help: 'How many times people or other systems asked the selected services to do something, including requests that failed.'
  }
};
const MODES = { week: 'This week', day: 'Since yesterday' };

function relativeChange(before, after) {
  if (!(before > 0) || after === null) return null;
  const change = Math.round((after / before - 1) * 100);
  return `${change > 0 ? '+' : ''}${change}%`;
}

function periodLabel(from, to) {
  return from === to ? dateLabel(to) : `${dateLabel(from)}–${dateLabel(to)}`;
}

function describeSignal({ metric, current, previous }) {
  const spec = METRICS[metric];
  const change = metric === 'rate' ? points(current.rate - previous.rate) : relativeChange(previous[metric], current[metric]);
  return { label: spec.status, change, before: spec.format(previous[metric]), after: spec.format(current[metric]) };
}

function explainDay(day, metric, value) {
  if (value === null) return metric === 'latency' ? 'No response-time measurements recorded.' : 'No request data for this day.';
  if (metric === 'latency') return 'Middle of the reported p95 readings for this day.';
  return `${number.format(day.errors)} of ${number.format(day.requests)} requests failed.`;
}

function Trend({ daily }) {
  const [metric, setMetric] = useState('rate');
  const [hoveredDate, setHoveredDate] = useState(null);
  const [focusedDate, setFocusedDate] = useState(null);
  const activeDate = focusedDate ?? hoveredDate;
  const spec = METRICS[metric];
  const values = daily.map(day => day.observed ? day[metric] : null);
  const peak = Math.max(0, ...values.map(value => (value ?? 0) * spec.scale));
  const step = Math.max(1, 10 ** Math.floor(Math.log10(peak || 1)));
  const ceiling = Math.max(1, Math.ceil(peak / step) * step);
  const heights = values.map(value => value === null ? null : 100 * value * spec.scale / ceiling);
  const tickIndexes = new Set([0, Math.floor(daily.length / 2), daily.length - 1]);
  const coordinates = daily.map((day, index) => ({
    x: (index + 0.5) * 1000 / daily.length,
    y: heights[index] === null ? null : 160 - 1.6 * heights[index]
  }));
  const path = coordinates.map(({ x, y }, index) =>
    y === null ? '' : `${coordinates[index - 1]?.y != null ? 'L' : 'M'}${x},${y}`
  ).join(' ');
  const activeIndex = daily.findIndex(day => day.date === activeDate);
  const activeDay = daily[activeIndex];

  return (
    <section className="panel trend" aria-labelledby="trend-title">
      <div className="panel-header">
        <div>
          <h2 id="trend-title">Daily {spec.name.toLowerCase()}</h2>
          <p>{metric === 'latency' ? 'Median of reported daily p95 values' : periodLabel(daily[0].date, daily.at(-1).date)}</p>
        </div>
        <div className="segments" role="group" aria-label="Trend metric">
          {Object.entries(METRICS).map(([key, option]) => (
            <button key={key} type="button" aria-pressed={metric === key} onClick={() => setMetric(key)}>{option.label}</button>
          ))}
        </div>
      </div>
      <div className="chart">
        <div className="axis" aria-hidden="true">
          <span>{spec.axis(ceiling)}</span><span>{spec.axis(ceiling / 2)}</span><span>{spec.axis(0)}</span>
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
                  style={{ '--point': `${heights[index] ?? 0}%` }}
                  aria-label={`${dateLabel(day.date)}, ${spec.name}: ${values[index] === null ? 'no data' : spec.format(values[index])}. ${explainDay(day, metric, values[index])}`}
                  onPointerEnter={() => setHoveredDate(day.date)}
                  onPointerMove={() => { setFocusedDate(null); setHoveredDate(day.date); }}
                  onPointerLeave={() => setHoveredDate(null)}
                  onFocus={() => setFocusedDate(day.date)}
                  onBlur={() => setFocusedDate(null)}
                  onClick={() => setFocusedDate(day.date)}
                  onKeyDown={event => {
                    if (event.key === 'Escape') {
                      setFocusedDate(null);
                      setHoveredDate(null);
                    }
                  }}
                >
                  {values[index] !== null && <span className="point" data-visible={activeDate === day.date || (heights[index - 1] == null && heights[index + 1] == null)} />}
                </button>
                {tickIndexes.has(index) && <span className="tick">{dateLabel(day.date)}</span>}
              </div>
            ))}
          </div>
          {activeDay && <div className="chart-tooltip" aria-hidden="true" style={{
            '--chart-x': `${coordinates[activeIndex].x / 10}%`,
            '--chart-y': `${heights[activeIndex] ?? 0}%`
          }}>
            <strong>{dateLabel(activeDay.date)} · {spec.name} {spec.format(values[activeIndex])}</strong>
            <span>{explainDay(activeDay, metric, values[activeIndex])}</span>
          </div>}
        </div>
      </div>
    </section>
  );
}

function KeyNumbers({ comparison, totals, mode }) {
  const current = comparison?.current ?? totals;
  const previous = comparison?.previous;
  const window = comparison ? periodLabel(comparison.recentStart, comparison.recentEnd) : 'Selected dates';
  return (
    <section className="metrics" aria-label="Key numbers">
      {Object.entries(METRICS).map(([metric, spec]) => {
        const change = previous ? relativeChange(previous[metric], current[metric]) : null;
        return (
          <article key={metric}>
            <div className="metric-heading">
              <h2>{spec.name} <span>· {window}</span></h2>
              <HelpHint text={spec.help} align={{ rate: 'start', latency: 'center', requests: 'end' }[metric]}>
                {hintId => <button type="button" className="info-button" aria-label={`About ${spec.name.toLowerCase()}`} aria-describedby={hintId}>?</button>}
              </HelpHint>
            </div>
            <p>{spec.format(current[metric] ?? null)}</p>
            {change && <div className="metric-change">{change} {mode === 'week' ? 'vs previous week' : 'vs previous day'}</div>}
            {metric === 'rate' && <div className="metric-detail">{number.format(current.errors)} failed requests</div>}
            {metric === 'latency' && <div className="metric-detail">Median of recorded p95 values</div>}
          </article>
        );
      })}
    </section>
  );
}

function Priorities({ priorities, comparison, pending, service, onSelect }) {
  return (
    <section className="panel priorities" aria-labelledby="priorities-title">
      <div className="panel-header">
        <div>
          <h2 id="priorities-title">Start here</h2>
          {comparison && <p>{periodLabel(comparison.recentStart, comparison.recentEnd)} vs. {periodLabel(comparison.previousStart, comparison.previousEnd)}</p>}
        </div>
      </div>
      {!priorities.length && <p className="brief-note">{comparison ? 'No services crossed the alert thresholds in this comparison.' : 'Choose a later end date to compare complete periods.'}</p>}
      {!!priorities.length && <ul className="priority-list">
        {priorities.map(signal => {
          const { service: name, current, previousStart, previousEnd, recentStart, recentEnd } = signal;
          const { label, change, before, after } = describeSignal(signal);
          return (
            <li className="priority" key={name}>
              <div className="priority-main">
                {service ? <strong>{name}</strong> : <button className="service-link" disabled={pending} onClick={() => onSelect(name)}>{name} <span aria-hidden="true">↗</span></button>}
                <h3>{label} <span>{change}</span></h3>
                <p>{before} → {after}</p>
              </div>
              <details className="priority-details">
                <summary>View comparison</summary>
                <p>{periodLabel(previousStart, previousEnd)} compared with {periodLabel(recentStart, recentEnd)}. {number.format(current.errors)} of {number.format(current.requests)} requests failed in the latest period.</p>
              </details>
            </li>
          );
        })}
      </ul>}
    </section>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [search, setSearch] = useState('');
  const [mode, setMode] = useState('week');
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

  const brief = data?.brief?.[mode];
  const signals = brief?.signals ?? [];
  const priorities = signals.slice(0, 3);
  const [lead, ...otherPriorities] = priorities;
  const leadSignal = lead && describeSignal(lead);
  const serviceStatus = new Map(signals.map(({ service, metric, score }) => [service, { metric, score }]));
  const breakdown = data?.breakdown.filter(item =>
    `${item.service} ${item.regions.join(' ')}`.includes(search.trim().toLowerCase())
  ).sort((a, b) => (serviceStatus.get(b.service)?.score ?? 0) - (serviceStatus.get(a.service)?.score ?? 0));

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
            <div aria-live="polite" aria-atomic="true">
              <h1 id="brief-title">
                {lead ? <>Focus {otherPriorities.length ? 'first ' : ''}on <span>{lead.service}</span>.</>
                  : !data ? 'The morning brief.'
                    : brief?.overview ? 'No immediate priorities.' : 'More data needed.'}
              </h1>
              {leadSignal && <p className="brief-note lead-signal">
                <strong>{leadSignal.label}</strong> <span>{leadSignal.change}</span>{' · '}{leadSignal.before} → {leadSignal.after}
              </p>}
              {otherPriorities.length > 0 && <ul className="brief-followups" aria-label="Also investigate">
                {otherPriorities.map(signal => {
                  const { label, change } = describeSignal(signal);
                  return <li key={signal.service}><strong>{signal.service}</strong> · {label.toLowerCase()} {change}</li>;
                })}
              </ul>}
              {data && !lead && <p className="brief-note">{brief?.overview
                ? 'No service in this view crossed an alert threshold.'
                : `Choose an end date with ${mode === 'week' ? '14' : '2'} days of data for the comparison.`}</p>}
            </div>
            {data && <div className="brief-controls">
              <div className="segments comparison-toggle" role="group" aria-label="Comparison period">
                {Object.entries(MODES).map(([key, label]) => (
                  <button key={key} type="button" aria-pressed={mode === key} onClick={() => setMode(key)}>{label}</button>
                ))}
              </div>
              <ServiceFilter data={data} pending={pending} onService={selectService} />
            </div>}
          </div>
        </section>

        {pending && <p role="status" className={data ? 'sr-only' : 'state'}>Loading usage data…</p>}
        {error && <div className="state error" role="alert">{error}{!data && <button onClick={() => load()}>Try again</button>}</div>}
        {data && (
          <>
            <KeyNumbers comparison={brief?.overview} totals={{ ...data.totals, latency: data.selectedLatency }} mode={mode} />

            <Priorities priorities={priorities} comparison={brief?.overview} pending={pending} service={data.service} onSelect={selectService} />

            <DateFilters data={data} pending={pending} onDates={(from, to) => load({ service: data.service, from, to })} />

            <Trend daily={data.daily} />

            <section className="panel services" aria-labelledby="services-title">
              <div className="panel-header">
                <div><h2 id="services-title">Service breakdown</h2><p>{periodLabel(data.from, data.to)} · Flagged services first</p></div>
                <input className="search" type="search" aria-label="Search services or regions" placeholder="Search service or region" value={search} onChange={event => setSearch(event.target.value)} />
              </div>
              <div className="table-scroll" tabIndex={0} role="region" aria-label="Service metrics table">
                <table>
                  <thead><tr><th scope="col">Service</th><th scope="col">Status</th><th scope="col">Error rate</th><th scope="col">Median p95</th><th scope="col">Requests</th><th scope="col">Failures</th></tr></thead>
                  <tbody>
                    {breakdown.map(item => <tr key={item.service}>
                      <th scope="row">{data.service ? item.service : <button className="service-link" disabled={pending} onClick={() => selectService(item.service)}>{item.service}</button>}<small>{item.regions.join(', ')}</small></th>
                      <td><span className={serviceStatus.has(item.service) ? 'status flagged' : 'status'}>
                        {METRICS[serviceStatus.get(item.service)?.metric]?.status ?? (brief?.comparisons[item.service] ? 'No alert' : 'No comparison')}
                      </span></td>
                      <td>{percent(item.rate)}</td>
                      <td>{METRICS.latency.format(item.latency)}</td>
                      <td>{number.format(item.requests)}</td>
                      <td>{number.format(item.errors)}</td>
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
              <p>Alerts flag an error rate up at least 50% and 0.10 percentage points, a median p95 up at least 20%, or traffic down at least 25%.</p>
            </details>
          </>
        )}
      </main>
    </>
  );
}
