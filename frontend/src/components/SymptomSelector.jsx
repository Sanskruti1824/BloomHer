import { Check } from 'lucide-react';
import { SYMPTOM_OPTIONS } from './symptomOptions.js';

export default function SymptomSelector({ selectedSymptoms, onToggle }) {
  const selectedNames = new Set(selectedSymptoms.map((item) => item.name));
  return <fieldset className="symptom-selector">
    <legend>What did you notice? <span>Select all that apply.</span></legend>
    <div className="symptom-option-grid">{SYMPTOM_OPTIONS.map(({ name, icon: Icon }) => {
      const selected = selectedNames.has(name);
      return <button
        className={`symptom-option${selected ? ' selected' : ''}`}
        type="button"
        aria-pressed={selected}
        onClick={() => onToggle(name)}
        key={name}
      ><span className="symptom-option-icon"><Icon size={17} /></span><span>{name}</span>{selected && <Check size={14} className="symptom-check" />}</button>;
    })}</div>
  </fieldset>;
}
