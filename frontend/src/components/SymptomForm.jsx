import { ArrowRight, CalendarDays, Flower2, StickyNote, X } from 'lucide-react';
import { useState } from 'react';
import { FormError } from './AuthFrame.jsx';
import SeveritySelector from './SeveritySelector.jsx';
import SymptomSelector from './SymptomSelector.jsx';

function todayDateKey() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
}

function findCycleForDate(cycles, date) {
  return cycles.find((cycle) => cycle.periodStartDate <= date && cycle.periodEndDate >= date) || null;
}

export default function SymptomForm({ initialLog, cycles, onSave, onCancel, submitting, error }) {
  const [date, setDate] = useState(initialLog?.date || todayDateKey());
  const [symptoms, setSymptoms] = useState(initialLog?.symptoms || []);
  const [notes, setNotes] = useState(initialLog?.notes || '');
  const [formError, setFormError] = useState('');
  const cycleContext = findCycleForDate(cycles, date);

  function toggleSymptom(name) {
    setSymptoms((current) => current.some((item) => item.name === name)
      ? current.filter((item) => item.name !== name)
      : [...current, { name, severity: 'Mild' }]);
    setFormError('');
  }

  function changeSeverity(name, severity) {
    setSymptoms((current) => current.map((item) => item.name === name ? { ...item, severity } : item));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');
    if (!date) {
      setFormError('Choose the date for this log.');
      return;
    }
    if (symptoms.length === 0) {
      setFormError('Select at least one symptom to save a daily log.');
      return;
    }
    await onSave({ date, symptoms, notes: notes.trim() });
  }

  return <form className="symptom-form-card" onSubmit={handleSubmit} noValidate>
    <div className="symptom-form-heading"><span className="symptom-form-icon"><Flower2 size={19} /></span><div><div className="section-kicker">{initialLog ? 'UPDATE YOUR NOTES' : 'A MOMENT TO CHECK IN'}</div><h2>{initialLog ? 'Edit daily log' : 'Log your symptoms'}</h2></div>{initialLog && <button className="icon-button" type="button" aria-label="Cancel editing" onClick={onCancel}><X size={17} /></button>}</div>
    <p className="symptom-form-intro">Choose what you noticed and how it felt for you. These notes are personal tracking information, not a diagnosis.</p>
    <FormError message={error || formError} />
    <label className="form-field symptom-date-field" htmlFor="symptom-date"><span><CalendarDays size={15} /> Log date</span><input className="symptom-date-input" id="symptom-date" name="date" type="date" value={date} onChange={(event) => { setDate(event.target.value); setFormError(''); }} required /></label>
    {cycleContext ? <div className="cycle-context-note"><Flower2 size={15} /><span>This date falls within a period you recorded ({cycleContext.periodStartDate} to {cycleContext.periodEndDate}). This is date context only; it does not explain the symptom.</span></div> : <div className="cycle-context-note neutral-context"><CalendarDays size={15} /><span>{cycles.length ? 'No recorded period overlaps this date. You can still save your log.' : 'Cycle context is optional. You can log symptoms even without period records.'}</span></div>}
    <SymptomSelector selectedSymptoms={symptoms} onToggle={toggleSymptom} />
    {symptoms.length > 0 && <fieldset className="selected-severity-list"><legend>How intense did each feel?</legend>{symptoms.map((item) => <div className="selected-severity-row" key={item.name}><span>{item.name}</span><SeveritySelector value={item.severity} onChange={(severity) => changeSeverity(item.name, severity)} symptomName={item.name} /></div>)}</fieldset>}
    <label className="form-field symptom-notes-field" htmlFor="symptom-notes"><span><StickyNote size={15} /> Personal notes <small>Optional</small></span><textarea id="symptom-notes" name="notes" maxLength="1000" rows="3" placeholder="Anything you would like to remember about today?" value={notes} onChange={(event) => setNotes(event.target.value)} /><small className="notes-count">{notes.length}/1000</small></label>
    <div className="symptom-form-actions"><button className="button" type="submit" disabled={submitting}>{submitting ? 'Saving log…' : initialLog ? 'Save changes' : 'Save daily log'} {!submitting && <ArrowRight size={16} />}</button>{initialLog && <button className="cycle-cancel-button" type="button" onClick={onCancel} disabled={submitting}>Cancel</button>}</div>
  </form>;
}
