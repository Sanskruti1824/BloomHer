import { ArrowDownUp, CalendarDays, Pencil, Trash2 } from 'lucide-react';

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(`${value}T00:00:00`));
}

export default function CycleHistory({ cycles, onEdit, onDelete }) {
  return <section className="cycle-history-card">
    <div className="cycle-history-heading"><div><div className="section-kicker">YOUR RECORDED PERIODS</div><h2>Cycle history</h2></div>{cycles.length > 0 && <span className="history-count">{cycles.length} {cycles.length === 1 ? 'record' : 'records'}</span>}</div>
    {cycles.length === 0 ? <div className="cycle-empty-state"><div className="empty-flower"><CalendarDays size={24} /></div><h3>Your timeline starts with one date.</h3><p>When you record a period, its start and end will be saved here. Add more over time to explore your own patterns.</p></div> : <>
      <div className="history-caption"><ArrowDownUp size={14} /> In chronological order · cycle length is measured between period start dates</div>
      <ol className="cycle-history-list">{cycles.map((cycle, index) => <li className="cycle-history-item" key={cycle.id}><div className="history-timeline"><span>{String(index + 1).padStart(2, '0')}</span><i /></div><div className="history-record"><div className="history-record-main"><div><h3>{formatDate(cycle.periodStartDate)}</h3><p>Ended {formatDate(cycle.periodEndDate)}</p></div><div className="history-duration"><strong>{cycle.periodDurationDays}</strong><span>{cycle.periodDurationDays === 1 ? 'period day' : 'period days'}</span></div></div><div className="history-record-bottom"><span className={`cycle-length-badge${cycle.cycleLengthDays ? '' : ' first-cycle'}`}>{cycle.cycleLengthDays ? `${cycle.cycleLengthDays}-day cycle` : 'First recorded period'}</span><div className="history-actions"><button className="text-action" type="button" onClick={() => onEdit(cycle)} aria-label={`Edit period starting ${formatDate(cycle.periodStartDate)}`}><Pencil size={14} /> Edit</button><button className="text-action delete-action" type="button" onClick={() => onDelete(cycle)} aria-label={`Delete period starting ${formatDate(cycle.periodStartDate)}`}><Trash2 size={14} /> Delete</button></div></div></div></li>)}</ol>
    </>}
  </section>;
}
