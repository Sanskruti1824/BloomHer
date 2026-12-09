import { ArrowLeft, ArrowRight, AtSign, Flower2, LockKeyhole, UserRound } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthFrame, FieldError, FormError } from '../components/AuthFrame.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { getApiError } from '../services/api.js';

export default function SignupPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '', privacyConsent: false });
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  function update(event) {
    const { name, value, checked, type } = event.target;
    setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }));
    setFieldErrors((current) => ({ ...current, [name]: '' }));
    setError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setFieldErrors({});
    if (form.password !== form.confirmPassword) {
      setFieldErrors({ confirmPassword: 'Your passwords do not match.' });
      return;
    }
    if (!form.privacyConsent) {
      setFieldErrors({ privacyConsent: 'Please confirm the account and privacy notice to continue.' });
      return;
    }
    setSubmitting(true);
    try {
      await register({ name: form.name, email: form.email, password: form.password, privacyConsent: form.privacyConsent });
      navigate('/profile', { replace: true });
    } catch (submitError) {
      setError(getApiError(submitError));
      setFieldErrors(submitError.response?.data?.error?.fields || {});
    } finally {
      setSubmitting(false);
    }
  }

  return <AuthFrame eyebrow="YOUR SPACE STARTS HERE" title="Let’s begin" highlight="together."
    description="Create a private account to keep your health journey in one place."
    footer={<>Already have an account? <Link to="/login">Sign in <ArrowRight size={14} /></Link></>}>
    <form className="auth-form signup-form" onSubmit={handleSubmit} noValidate>
      <FormError message={error} />
      <label className="form-field" htmlFor="name"><span>Your name</span><span className="input-wrap"><UserRound size={17} /><input id="name" name="name" autoComplete="name" maxLength="60" placeholder="How should we call you?" value={form.name} onChange={update} aria-invalid={Boolean(fieldErrors.name)} aria-describedby={fieldErrors.name ? 'name-error' : undefined} required /></span><FieldError id="name-error" message={fieldErrors.name} /></label>
      <label className="form-field" htmlFor="email"><span>Email address</span><span className="input-wrap"><AtSign size={17} /><input id="email" name="email" type="email" autoComplete="email" inputMode="email" placeholder="you@example.com" value={form.email} onChange={update} aria-invalid={Boolean(fieldErrors.email)} aria-describedby={fieldErrors.email ? 'email-error' : undefined} required /></span><FieldError id="email-error" message={fieldErrors.email} /></label>
      <label className="form-field" htmlFor="password"><span>Password <small>At least 10 characters</small></span><span className="input-wrap"><LockKeyhole size={17} /><input id="password" name="password" type="password" autoComplete="new-password" minLength="10" maxLength="72" placeholder="Create a strong password" value={form.password} onChange={update} aria-invalid={Boolean(fieldErrors.password)} aria-describedby={fieldErrors.password ? 'password-error' : undefined} required /></span><FieldError id="password-error" message={fieldErrors.password} /></label>
      <label className="form-field" htmlFor="confirmPassword"><span>Confirm password</span><span className="input-wrap"><LockKeyhole size={17} /><input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" maxLength="72" placeholder="Enter it once more" value={form.confirmPassword} onChange={update} aria-invalid={Boolean(fieldErrors.confirmPassword)} aria-describedby={fieldErrors.confirmPassword ? 'confirm-password-error' : undefined} required /></span><FieldError id="confirm-password-error" message={fieldErrors.confirmPassword} /></label>
      <div className="consent-block"><label className="consent-label" htmlFor="privacyConsent"><input id="privacyConsent" name="privacyConsent" type="checkbox" checked={form.privacyConsent} onChange={update} aria-invalid={Boolean(fieldErrors.privacyConsent)} /><span><Flower2 size={14} /> I agree my name and email will be stored for account access. This prototype is educational, not a diagnosis or medical advice.</span></label><FieldError id="consent-error" message={fieldErrors.privacyConsent} /></div>
      <button className="button auth-submit" type="submit" disabled={submitting}>{submitting ? 'Creating your account…' : 'Create account'} {!submitting && <ArrowRight size={17} />}</button>
      <Link className="auth-back-link" to="/"><ArrowLeft size={14} /> Back to BloomHer</Link>
    </form>
  </AuthFrame>;
}
