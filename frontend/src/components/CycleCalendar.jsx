import { ChevronLeft, ChevronRight, Flower2 } from 'lucide-react';
import { useMemo, useState } from 'react';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function localDateKey(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatMonth(date) {
  return new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(date);
}

export default function CycleCalendar({ cycles }) {
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });

  const days = useMemo(() => {
    const year = visibleMonth.getFullYear();
    const month = visibleMonth.getMonth();
    const offset = (new Date(year, month, 1).getDay() + 6) % 7;
    return [
      ...Array(offset).fill(null),
      ...Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_value, index) => index + 1),
    ];
  }, [visibleMonth]);

  const today = new Date();
  const todayKey = localDateKey(today.getFullYear(), today.getMonth(), today.getDate());
  function moveMonth(amount) {
    setVisibleMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1));
  }

  return <section className="cycle-calendar-card" aria-label="Period calendar">
    <div className="cycle-calendar-header"><div><div className="section-kicker">YOUR RECENT DATES</div><h2>Cycle calendar</h2></div><div className="calendar-month-control"><button className="icon-button" type="button" aria-label="Previous month" onClick={() => moveMonth(-1)}><ChevronLeft size={18} /></button><strong aria-live="polite">{formatMonth(visibleMonth)}</strong><button className="icon-button" type="button" aria-label="Next month" onClick={() => moveMonth(1)}><ChevronRight size={18} /></button></div></div>
    <div className="calendar-grid" role="grid" aria-label={formatMonth(visibleMonth)}>
      {WEEKDAYS.map((weekday) => <div className="calendar-weekday" role="columnheader" key={weekday}>{weekday}</div>)}
      {days.map((day, index) => {
        if (day === null) return <div className="calendar-day calendar-day-empty" role="gridcell" aria-hidden="true" key={`blank-${index}`} />;
        const key = localDateKey(visibleMonth.getFullYear(), visibleMonth.getMonth(), day);
        const inPeriod = cycles.some((cycle) => key >= cycle.periodStartDate && key <= cycle.periodEndDate);
        return <div className={`calendar-day${inPeriod ? ' is-period-day' : ''}${key === todayKey ? ' is-today' : ''}`} role="gridcell" aria-label={`${key}${inPeriod ? ', period recorded' : ''}${key === todayKey ? ', today' : ''}`} key={key}><span>{day}</span>{inPeriod && <i aria-hidden="true" />}</div>;
      })}
    </div>
    <div className="calendar-legend"><span><i aria-hidden="true" /> Recorded period</span><small><Flower2 size={14} /> Estimates are shown separately and are not guaranteed.</small></div>
    {cycles.length === 0 && <p className="calendar-empty-note">Log a period to see your dates highlighted here.</p>}
  </section>;
}
