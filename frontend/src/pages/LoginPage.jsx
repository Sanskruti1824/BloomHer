import { ArrowLeft, ArrowRight, AtSign, LockKeyhole } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthFrame, FieldError, FormError } from '../components/AuthFrame.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { getApiError } from '../services/api.js';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setFieldErrors((current) => ({ ...current, [event.target.name]: '' }));
    setError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setFieldErrors({});
    setSubmitting(true);
    try {
      await login({ email: form.email, password: form.password });
      navigate(location.state?.from?.pathname || '/profile', { replace: true });
    } catch (submitError) {
      setError(getApiError(submitError));
      setFieldErrors(submitError.response?.data?.error?.fields || {});
    } finally {
      setSubmitting(false);
    }
  }

  return <AuthFrame eyebrow="WELCOME BACK" title="Good to see" highlight="you."
    description="Sign in to return to your own private health space."
    footer={<>New to BloomHer? <Link to="/signup">Create an account <ArrowRight size={14} /></Link></>}>
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      <FormError message={error} />
      {location.state?.message && <div className="form-success" role="status">{location.state.message}</div>}
      <label className="form-field" htmlFor="email"><span>Email address</span><span className="input-wrap"><AtSign size={17} /><input id="email" name="email" type="email" autoComplete="email" inputMode="email" placeholder="you@example.com" value={form.email} onChange={update} aria-invalid={Boolean(fieldErrors.email)} aria-describedby={fieldErrors.email ? 'email-error' : undefined} required /></span><FieldError id="email-error" message={fieldErrors.email} /></label>
      <label className="form-field" htmlFor="password"><span>Password</span><span className="input-wrap"><LockKeyhole size={17} /><input id="password" name="password" type="password" autoComplete="current-password" placeholder="Your password" value={form.password} onChange={update} aria-invalid={Boolean(fieldErrors.password)} aria-describedby={fieldErrors.password ? 'password-error' : undefined} required /></span><FieldError id="password-error" message={fieldErrors.password} /></label>
      <button className="button auth-submit" type="submit" disabled={submitting}>{submitting ? 'Signing you in…' : 'Sign in'} {!submitting && <ArrowRight size={17} />}</button>
      <Link className="auth-back-link" to="/"><ArrowLeft size={14} /> Back to BloomHer</Link>
    </form>
  </AuthFrame>;
}
