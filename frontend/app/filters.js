'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import HelpHint from './help-hint';

const DAYS = [7, 14, 30];
const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const OFFSETS = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const fullDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'full', timeZone: 'UTC' });
const monthDate = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });

const utc = date => new Date(`${date}T00:00:00Z`);
const iso = date => date.toISOString().slice(0, 10);

function moveDay(date, offset) {
  const day = utc(date);
  day.setUTCDate(day.getUTCDate() + offset);
  return iso(day);
}

function moveMonth(month, offset) {
  const first = utc(`${month}-01`);
  first.setUTCMonth(first.getUTCMonth() + offset);
  return iso(first).slice(0, 7);
}

function labelRange(from, to) {
  const first = shortDate.format(utc(from));
  if (from === to) return `${first}, ${from.slice(0, 4)}`;
  if (from.slice(0, 4) !== to.slice(0, 4)) {
    return `${first}, ${from.slice(0, 4)} – ${shortDate.format(utc(to))}, ${to.slice(0, 4)}`;
  }
  return `${first} – ${shortDate.format(utc(to))}, ${to.slice(0, 4)}`;
}

function FilterDialog({ title, onClose, children }) {
  const dialog = useRef(null);
  useLayoutEffect(() => {
    const element = dialog.current;
    element.showModal();
    element.querySelector('[data-initial-focus]')?.focus({ preventScroll: true });
    return () => element.close();
  }, []);
  return (
    <dialog
      className="filter-dialog"
      ref={dialog}
      aria-label={title}
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="dialog-content">
        <header className="dialog-heading">
          <h2>{title}</h2>
          <button className="icon-button" type="button" aria-label="Close picker" onClick={onClose}>×</button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

function ServicePicker({ services, service, onPick, onClose }) {
  const [query, setQuery] = useState('');
  const term = query.trim().toLowerCase();
  const matching = ['', ...services].filter(name => (name || 'all services').includes(term));
  return (
    <FilterDialog title="Choose a service" onClose={onClose}>
      <input className="picker-search" type="search" aria-label="Find a service" placeholder="Find a service…" data-initial-focus value={query}
        onChange={event => setQuery(event.target.value)}
        onKeyDown={event => { if (event.key === 'Enter' && matching.length === 1) onPick(matching[0]); }} />
      <div className="service-options" role="group" aria-label="Available services">
        {matching.map(name => (
          <button key={name} type="button" aria-pressed={name === service} onClick={() => onPick(name)}>
            {name || 'All services'}{name === service && <span aria-hidden="true">✓</span>}
          </button>
        ))}
      </div>
      {!matching.length && <p className="picker-hint">No matching services.</p>}
    </FilterDialog>
  );
}

function RangePicker({ firstDate, lastDate, from, to, onPick, onClose }) {
  const [draft, setDraft] = useState({ from, to });
  const [activeDay, setActiveDay] = useState(from);
  const table = useRef(null);
  const focusRequested = useRef(false);
  const month = activeDay.slice(0, 7);
  const monthStart = `${month}-01`;
  const firstWeekday = utc(monthStart).getUTCDay();
  const daysInMonth = utc(moveDay(`${moveMonth(month, 1)}-01`, -1)).getUTCDate();
  const rowCount = Math.ceil((firstWeekday + daysInMonth) / 7);

  function focusDay(date) {
    const next = date < firstDate ? firstDate : date > lastDate ? lastDate : date;
    if (next === activeDay) return;
    focusRequested.current = true;
    setActiveDay(next);
  }

  function browseMonth(offset) {
    const next = `${moveMonth(month, offset)}-01`;
    setActiveDay(next < firstDate ? firstDate : next);
  }

  useLayoutEffect(() => {
    if (!focusRequested.current) return;
    table.current.querySelector('button[tabindex="0"]')?.focus();
    focusRequested.current = false;
  }, [activeDay]);

  function chooseDay(day) {
    setActiveDay(day);
    if (draft.to) {
      setDraft({ from: day, to: '' });
    } else {
      const [start, end] = [draft.from, day].sort();
      setDraft({ from: start, to: end });
    }
  }

  return (
    <FilterDialog title="Choose a date range" onClose={onClose}>
      <p className="picker-hint" aria-live="polite">
        {draft.to ? 'Pick a start date, then an end date.' : 'Pick an end date, or apply for the selected day.'}
      </p>
      <div className="calendar-heading">
        <button className="icon-button" type="button" aria-label="Previous month" disabled={month <= firstDate.slice(0, 7)}
          onClick={() => browseMonth(-1)}>‹</button>
        <strong aria-live="polite">{monthDate.format(utc(monthStart))}</strong>
        <button className="icon-button" type="button" aria-label="Next month" disabled={month >= lastDate.slice(0, 7)}
          onClick={() => browseMonth(1)}>›</button>
      </div>
      <table className="calendar" ref={table} aria-label={monthDate.format(utc(monthStart))}>
        <thead><tr>{WEEK.map(day => <th key={day} scope="col">{day}</th>)}</tr></thead>
        <tbody>
          {Array.from({ length: rowCount }, (_, week) => (
            <tr key={week}>
              {WEEK.map((weekday, column) => {
                const dayNumber = week * 7 + column - firstWeekday + 1;
                if (dayNumber < 1 || dayNumber > daysInMonth) return <td key={weekday} />;
                const day = `${month}-${String(dayNumber).padStart(2, '0')}`;
                const inRange = day >= draft.from && day <= (draft.to || draft.from);
                return (
                  <td key={weekday}>
                    <button type="button" className="calendar-day" disabled={day < firstDate || day > lastDate}
                      tabIndex={activeDay === day ? 0 : -1} data-initial-focus={activeDay === day ? '' : undefined}
                      aria-label={fullDate.format(utc(day))} aria-pressed={inRange}
                      data-edge={day === draft.from || day === draft.to}
                      onClick={() => chooseDay(day)}
                      onKeyDown={event => {
                        const offset = OFFSETS[event.key];
                        if (offset === undefined) return;
                        event.preventDefault();
                        focusDay(moveDay(day, offset));
                      }}>
                      {dayNumber}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <footer className="calendar-footer">
        <p aria-live="polite">{labelRange(draft.from, draft.to || draft.from)}</p>
        <button className="primary" type="button" onClick={() => onPick(draft.from, draft.to || draft.from)}>Apply dates</button>
      </footer>
    </FilterDialog>
  );
}

export function ServiceFilter({ data, pending, onService }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <div className="field service-field">
      <label htmlFor="choose-service">Service</label>
      <HelpHint align="end" text="Choose one service to see its priorities, numbers, and trends, or choose All services for the full picture.">
        {hintId => <button id="choose-service" className="filter-trigger" type="button" aria-haspopup="dialog" aria-describedby={hintId} disabled={pending} onClick={() => setOpen(true)}>
          <span>{data.service || 'All services'}</span><span aria-hidden="true">⌄</span>
        </button>}
      </HelpHint>
      {open && <ServicePicker services={data.services} service={data.service} onClose={close}
        onPick={service => {
          close();
          if (service !== data.service) onService(service);
        }} />}
    </div>
  );
}

export function DateFilters({ data, pending, onDates }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <section className="filters" aria-label="Chart and table filters">
      <div className="field date-field">
        <label htmlFor="choose-dates">Chart and table dates</label>
        <HelpHint text="Pick dates for the chart and table. The end date is also the last day used in the morning comparison.">
          {hintId => <button id="choose-dates" className="filter-trigger" type="button" aria-haspopup="dialog" aria-describedby={hintId} disabled={pending} onClick={() => setOpen(true)}>
            <span>{labelRange(data.from, data.to)}</span><span className="calendar-icon" aria-hidden="true" />
          </button>}
        </HelpHint>
      </div>
      <div className="quick-range" role="group" aria-label="Latest days">
        {DAYS.map(days => (
          <button key={days} type="button" aria-pressed={data.to === data.lastDate && data.daily.length === days} disabled={pending}
            onClick={() => {
              const start = moveDay(data.lastDate, 1 - days);
              onDates(start < data.firstDate ? data.firstDate : start, data.lastDate);
            }}>
            {days}d
          </button>
        ))}
      </div>
      {open && <RangePicker firstDate={data.firstDate} lastDate={data.lastDate} from={data.from} to={data.to} onClose={close}
        onPick={(from, to) => {
          close();
          if (from !== data.from || to !== data.to) onDates(from, to);
        }} />}
    </section>
  );
}
