import { SYMPTOM_SEVERITIES } from './symptomOptions.js';

export default function SeveritySelector({ value, onChange, symptomName }) {
  return <div className="severity-control" role="radiogroup" aria-label={`Severity for ${symptomName}`}>
    {SYMPTOM_SEVERITIES.map((severity) => <button
      className={`severity-option severity-${severity.toLowerCase()}${value === severity ? ' selected' : ''}`}
      type="button"
      role="radio"
      aria-checked={value === severity}
      key={severity}
      onClick={() => onChange(severity)}
    >{severity}</button>)}
  </div>;
}
