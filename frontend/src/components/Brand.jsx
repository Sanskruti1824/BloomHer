import { Link } from 'react-router-dom';

export default function Brand({ className = '', to = '/', label = 'BloomHer home' }) {
  return <Link className={`brand ${className}`.trim()} to={to} aria-label={label}>
    <span className="brand-mark"><img className="bloomher-symbol" src="/bloomher-mark.svg" alt="" /></span>
    <span className="brand-wordmark">BloomHer</span>
  </Link>;
}
