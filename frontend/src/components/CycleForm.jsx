import { ArrowRight, CalendarDays, X } from 'lucide-react';
import { useState } from 'react';

function dayCount(start, end) {
  if (!start || !end || end < start) return null;
  return Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86400000) + 1;
}

export default function CycleForm({ cycles, initialCycle, onSave, onCancel, submitting }) {
  const [periodStartDate, setPeriodStartDate] = useState(initialCycle?.periodStartDate || '');
  const [periodEndDate, setPeriodEndDate] = useState(initialCycle?.periodEndDate || '');
  const [validationError, setValidationError] = useState('');
  const duration = dayCount(periodStartDate, periodEndDate);

  async function handleSubmit(event) {
    event.preventDefault();
    setValidationError('');
    if (!periodStartDate || !periodEndDate) {
      setValidationError('Add both a start date and an end date.');
      return;
    }
    if (periodEndDate < periodStartDate) {
      setValidationError('The end date cannot be earlier than the start date.');
      return;
    }
    const overlaps = cycles.some((cycle) => cycle.id !== initialCycle?.id
      && periodStartDate <= cycle.periodEndDate
      && periodEndDate >= cycle.periodStartDate);
    if (overlaps) {
      setValidationError('Those dates overlap a period already in your history. Please review the dates.');
      return;
    }
    await onSave({ periodStartDate, periodEndDate });
  }

  return <form className="cycle-form-card" onSubmit={handleSubmit} noValidate>
    <div className="cycle-form-heading"><div className="cycle-card-icon"><CalendarDays size={18} /></div><div><div className="section-kicker">{initialCycle ? 'UPDATE YOUR HISTORY' : 'A NEW NOTE FOR YOUR TIMELINE'}</div><h2>{initialCycle ? 'Edit period dates' : 'Log a period'}</h2></div>{initialCycle && <button className="icon-button" type="button" onClick={onCancel} aria-label="Cancel editing"><X size={17} /></button>}</div>
    <p className="cycle-form-intro">Add the first and last day of bleeding. Your dates are stored privately in your account.</p>
    {validationError && <div className="cycle-alert" role="alert">{validationError}</div>}
    <div className="cycle-date-fields">
      <label className="form-field" htmlFor="periodStartDate"><span>Period start date</span><input className="cycle-date-input" id="periodStartDate" name="periodStartDate" type="date" value={periodStartDate} onChange={(event) => { setPeriodStartDate(event.target.value); setValidationError(''); }} required /></label>
      <label className="form-field" htmlFor="periodEndDate"><span>Period end date</span><input className="cycle-date-input" id="periodEndDate" name="periodEndDate" type="date" min={periodStartDate || undefined} value={periodEndDate} onChange={(event) => { setPeriodEndDate(event.target.value); setValidationError(''); }} required /></label>
    </div>
    {duration !== null && <div className="duration-preview">That period spans <strong>{duration} {duration === 1 ? 'day' : 'days'}</strong>, counting both start and end dates.</div>}
    <div className="cycle-form-actions"><button className="button" type="submit" disabled={submitting}>{submitting ? 'Saving…' : initialCycle ? 'Save changes' : 'Save period'} {!submitting && <ArrowRight size={16} />}</button>{initialCycle && <button className="cycle-cancel-button" type="button" onClick={onCancel} disabled={submitting}>Cancel</button>}</div>
  </form>;
}
