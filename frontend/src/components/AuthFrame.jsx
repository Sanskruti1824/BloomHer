import { Flower2, Heart, ShieldCheck } from 'lucide-react';
import Brand from './Brand.jsx';

export function AuthFrame({ children, eyebrow, title, highlight, description, footer }) {
  return <main className="auth-page">
    <section className="auth-visual" aria-label="BloomHer welcome">
      <Brand className="auth-brand" />
      <div className="auth-visual-copy"><span className="auth-kicker"><Flower2 size={14} /> BLOOM AT YOUR OWN PACE</span><h1>A softer space<br />to understand <em>you.</em></h1><p>Care, clarity, and a little more room to listen to your body.</p></div>
      <div className="auth-bloom-art" aria-hidden="true"><i /><i /><i /><i /><i /><b /></div>
      <div className="auth-visual-note"><ShieldCheck size={16} /> Your account is private to you.</div>
      <span className="auth-petal petal-top" aria-hidden="true">✿</span><span className="auth-petal petal-bottom" aria-hidden="true">✿</span>
    </section>
    <section className="auth-content"><div className="auth-content-inner">
      <Brand className="auth-mobile-brand" />
      <div className="auth-heading"><div className="section-kicker">{eyebrow}</div><h2>{title} <span>{highlight}</span></h2><p>{description}</p></div>
      {children}
      <div className="auth-footer">{footer}</div>
      <div className="auth-safety"><Heart size={13} /> For education and awareness. Not medical advice or a diagnosis.</div>
    </div></section>
  </main>;
}

export function FormError({ message, id = 'form-error' }) {
  if (!message) return null;
  return <div className="form-error" id={id} role="alert">{message}</div>;
}

export function FieldError({ message, id }) {
  if (!message) return null;
  return <span className="field-error" id={id}>{message}</span>;
}
