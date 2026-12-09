import { CalendarClock, CalendarDays, ChartNoAxesColumnIncreasing, Waves } from 'lucide-react';

function formatDate(value, options = { month: 'short', day: 'numeric', year: 'numeric' }) {
  if (!value) return null;
  return new Intl.DateTimeFormat(undefined, options).format(new Date(`${value}T00:00:00`));
}

export default function CycleSummary({ cycles, summary }) {
  const latest = cycles.at(-1);
  return <section className="cycle-summary-grid" aria-label="Cycle overview">
    <article className="cycle-summary-card average-summary"><div className="summary-icon"><Waves size={19} /></div><div className="summary-label">Average cycle length</div><strong>{summary.averageCycleLengthDays === null ? '—' : `${summary.averageCycleLengthDays} days`}</strong><p>{summary.averageCycleLengthDays === null ? 'Add three period starts to see your personal average.' : `Based on ${summary.cycleIntervalsCount} consecutive cycle intervals.`}</p></article>
    <article className="cycle-summary-card estimate-summary"><div className="summary-icon"><CalendarClock size={19} /></div><div className="summary-label">Next period estimate</div><strong>{summary.nextPeriodDate ? formatDate(summary.nextPeriodDate) : 'Not estimated yet'}</strong><p>{summary.nextPeriodIsEstimate ? 'An estimate from your history. Cycle timing can vary.' : 'More history is needed before we can estimate a date.'}</p></article>
    <article className="cycle-summary-card recent-summary"><div className="summary-icon"><CalendarDays size={19} /></div><div className="summary-label">Most recent period</div><strong>{latest ? `${latest.periodDurationDays} ${latest.periodDurationDays === 1 ? 'day' : 'days'}` : 'No entries yet'}</strong><p>{latest ? `${formatDate(latest.periodStartDate)} – ${formatDate(latest.periodEndDate)}` : 'Your recorded dates will appear here.'}</p></article>
    <article className="cycle-summary-card history-summary"><div className="summary-icon"><ChartNoAxesColumnIncreasing size={19} /></div><div className="summary-label">Periods recorded</div><strong>{cycles.length}</strong><p>Every record helps build a clearer personal timeline.</p></article>
  </section>;
}
