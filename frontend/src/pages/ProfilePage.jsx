import { Activity, ArrowLeft, CalendarDays, Check, Download, Flower2, HeartPulse, KeyRound, LogOut, Mail, ShieldCheck, Trash2, UserRound } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Brand from '../components/Brand.jsx';
import NotificationBell from '../components/NotificationBell.jsx';
import AIAssistantNavLink from '../components/AIAssistantNavLink.jsx';
import { api, getApiError } from '../services/api.js';
import { fetchNotificationPreferences, saveNotificationPreferences } from '../services/notificationService.js';

const GOALS = [
  ['cycle-awareness', 'Understand my cycle patterns'],
  ['symptom-understanding', 'Make sense of my symptoms'],
  ['care-preparation', 'Prepare for a care visit'],
  ['general-wellness', 'Support my general wellness'],
];
const TIME_ZONES = ['UTC', ...(Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone').filter((zone) => zone !== 'UTC') : ['Asia/Kolkata', 'America/New_York', 'Europe/London'])];
const dateField = (value) => value ? new Date(value).toISOString().slice(0, 10) : '';
const dateLabel = (value) => value ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${value.slice(0, 10)}T00:00:00Z`)) : 'Not available yet';
const ageFromDate = (value) => { if (!value) return null; const birth = new Date(`${value}T00:00:00Z`); const now = new Date(); return now.getUTCFullYear() - birth.getUTCFullYear() - (now.getUTCMonth() < birth.getUTCMonth() || (now.getUTCMonth() === birth.getUTCMonth() && now.getUTCDate() < birth.getUTCDate()) ? 1 : 0); };

export default function ProfilePage() {
  const { user, refreshProfile, updateProfile, logout, forgetSession } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({ name: user?.name || '', displayName: user?.displayName || '', dateOfBirth: dateField(user?.dateOfBirth), healthGoal: user?.healthGoal || 'general-wellness' });
  const [preferences, setPreferences] = useState(null);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '' });
  const [deleteForm, setDeleteForm] = useState({ currentPassword: '', confirmation: '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([refreshProfile(), fetchNotificationPreferences()])
      .then(([data, settings]) => {
        if (!active) return;
        setProfile(data);
        setForm({ name: data.user.name || '', displayName: data.user.displayName || '', dateOfBirth: dateField(data.user.dateOfBirth), healthGoal: data.user.healthGoal || 'general-wellness' });
        setPreferences(settings);
      })
      .catch((e) => { if (active) setError(getApiError(e)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const initials = useMemo(() => (user?.displayName || user?.name || 'B')
    .trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'B', [user?.displayName, user?.name]);
  const health = profile?.healthProfile;

  async function saveProfile(event) {
    event.preventDefault(); setBusy('profile'); setError(''); setNotice('');
    try {
      const saved = await updateProfile({ ...form, dateOfBirth: form.dateOfBirth || null });
      setForm({ name: saved.name || '', displayName: saved.displayName || '', dateOfBirth: dateField(saved.dateOfBirth), healthGoal: saved.healthGoal || 'general-wellness' });
      setProfile((current) => current ? { ...current, user: saved, age: ageFromDate(form.dateOfBirth) } : current);
      setNotice('Your profile details have been saved.');
    } catch (e) { setError(getApiError(e)); }
    finally { setBusy(''); }
  }

  async function savePreferences(event) {
    event.preventDefault(); if (!preferences) return;
    setBusy('preferences'); setError(''); setNotice('');
    try { setPreferences(await saveNotificationPreferences(preferences)); setNotice('Your reminder preferences have been saved.'); }
    catch (e) { setError(getApiError(e)); }
    finally { setBusy(''); }
  }

  async function changePassword(event) {
    event.preventDefault(); setBusy('password'); setError(''); setNotice('');
    try {
      const { data } = await api.post('/profile/password', passwordForm);
      forgetSession(); navigate('/login', { replace: true, state: { message: data.data.message } });
    } catch (e) { setError(getApiError(e)); }
    finally { setBusy(''); }
  }

  async function downloadData() {
    setBusy('export'); setError(''); setNotice('');
    try {
      const { data } = await api.get('/profile/export', { responseType: 'blob' });
      const url = URL.createObjectURL(data);
      const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'bloomher-health-data.json'; anchor.click(); URL.revokeObjectURL(url);
      setNotice('Your personal data export has been downloaded.');
    } catch (e) { setError(getApiError(e)); }
    finally { setBusy(''); }
  }

  async function confirmDeleteAccount(event) {
    event.preventDefault(); setBusy('delete'); setError('');
    try {
      await api.delete('/profile/account', { data: deleteForm });
      forgetSession(); navigate('/', { replace: true });
    } catch (e) { setError(getApiError(e)); }
    finally { setBusy(''); }
  }

  async function signOut() {
    setBusy('logout'); setError('');
    try { await logout(); navigate('/', { replace: true }); }
    catch (e) { setError(getApiError(e)); setBusy(''); }
  }

  function updatePreference(key, value) { setPreferences((current) => current ? { ...current, [key]: value } : current); }

  return <main className="profile-page advanced-profile-page">
    <header className="profile-topbar"><Brand/><nav className="profile-topnav" aria-label="Account navigation"><Link className="profile-cycle-link" to="/cycles">Cycle tracker</Link><Link className="profile-cycle-link" to="/symptoms">Symptoms</Link><Link className="profile-cycle-link" to="/assessment">PCOS assessment</Link><AIAssistantNavLink/><NotificationBell/><Link className="profile-home-link" to="/"><ArrowLeft size={16}/> Home</Link></nav></header>
    <section className="advanced-profile-wrap">
      <header className="profile-hero-card">
        <div className="profile-initials" aria-hidden="true">{initials}</div>
        <div className="profile-hero-copy"><span className="section-kicker">YOUR PRIVATE BLOOMHER PROFILE</span><h1>{user?.name || 'Your profile'}</h1><p className="profile-hero-email"><Mail size={16}/>{user?.email}</p><p className="profile-welcome-line">Your wellness journey starts with you 🌸</p></div>
        <a className="button profile-edit-jump" href="#personal-information"><UserRound size={17}/> Edit profile</a>
      </header>

      {error && <div className="cycle-alert profile-global-message" role="alert">{error}</div>}
      {notice && <div className="cycle-success profile-global-message" role="status"><Check size={17}/>{notice}</div>}
      {loading ? <div className="cycle-loading" role="status"><span className="loading-petal"/>Loading your private profile…</div> : <>
        <section className="profile-section-card" id="personal-information">
          <div className="profile-section-heading"><span className="profile-section-icon"><UserRound size={20}/></span><div><span className="section-kicker">A FEW DETAILS ABOUT YOU</span><h2>Personal information</h2></div></div>
          <form className="advanced-profile-form" onSubmit={saveProfile}>
            <label className="profile-control"><span>Full name</span><input required minLength={2} maxLength={60} autoComplete="name" value={form.name} onChange={(e)=>setForm({...form,name:e.target.value})}/></label>
            <label className="profile-control"><span>Preferred display name <small>Optional</small></span><input maxLength={60} value={form.displayName} onChange={(e)=>setForm({...form,displayName:e.target.value})}/></label>
            <label className="profile-control"><span>Date of birth <small>Optional</small></span><input type="date" max={new Date().toISOString().slice(0,10)} value={form.dateOfBirth} onChange={(e)=>setForm({...form,dateOfBirth:e.target.value})}/>{profile?.age != null && <em>Your age: {profile.age}</em>}</label>
            <label className="profile-control"><span>Email address</span><input type="email" value={user?.email || ''} readOnly aria-readonly="true"/><small>Email changes aren’t available until a verified email-change flow is added.</small></label>
            <label className="profile-control profile-goal-field"><span>Primary health-tracking goal</span><select value={form.healthGoal} onChange={(e)=>setForm({...form,healthGoal:e.target.value})}>{GOALS.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
            <div className="profile-form-actions"><button className="button" type="submit" disabled={busy==='profile'}>{busy==='profile'?'Saving…':'Save profile changes'} <Check size={17}/></button></div>
          </form>
        </section>

        <section className="profile-section-card" aria-labelledby="health-profile-title">
          <div className="profile-section-heading"><span className="profile-section-icon"><HeartPulse size={20}/></span><div><span className="section-kicker">YOUR TRACKING AT A GLANCE</span><h2 id="health-profile-title">My health profile</h2></div></div>
          <div className="health-profile-grid">
            <HealthMetric label="Average cycle length" value={health?.cycle.averageCycleLengthDays != null ? `${health.cycle.averageCycleLengthDays} days` : 'Not enough history'} detail={health?.cycle.recordedPeriods ? `${health.cycle.recordedPeriods} period records` : 'Log cycle dates to build your history'} icon={<Activity size={18}/>} />
            <HealthMetric label="Average period duration" value={health?.cycle.averagePeriodDurationDays != null ? `${health.cycle.averagePeriodDurationDays} days` : 'No cycle records yet'} icon={<CalendarDays size={18}/>} />
            <HealthMetric label="Last recorded period" value={dateLabel(health?.cycle.lastPeriodStartDate)} icon={<CalendarDays size={18}/>} />
            <HealthMetric label="Estimated next period" value={health?.cycle.estimatedNextPeriodDate ? dateLabel(health.cycle.estimatedNextPeriodDate) : 'Not enough cycle data'} detail={health?.cycle.estimateIsPrediction?'An estimate based on your logged dates.':'Cycle estimates need at least two complete intervals.'} icon={<Flower2 size={18}/>} />
          </div>
          <div className="profile-health-links"><Link to="/cycles">Open cycle tracker</Link><Link to="/symptoms">Open symptom tracker</Link><Link to="/assessment">Open PCOS/PCOD screening</Link></div>
          <div className="profile-health-lower">
            <div className="profile-screening-summary"><h3>Latest PCOS/PCOD screening</h3>{health?.screening ? <><time>{dateLabel(health.screening.date)}</time><p>{health.screening.summary}</p></> : <p>Complete an educational screening to see its date and summary here. This tool does not diagnose PCOS/PCOD.</p>}</div>
            <div className="profile-recent-symptoms"><h3>Recent symptom activity</h3><p>{health?.symptomActivity.logsInLastSevenDays || 0} check-ins in the last 7 days</p>{health?.symptomActivity.recentLogs.length ? <ul>{health.symptomActivity.recentLogs.slice(0,3).map((log)=><li key={log.date}><time>{dateLabel(log.date)}</time><span>{log.symptoms.join(', ')}</span></li>)}</ul> : <p>Start logging symptoms to see your recent activity.</p>}</div>
          </div>
        </section>

        <section className="profile-section-card">
          <div className="profile-section-heading"><span className="profile-section-icon"><Flower2 size={20}/></span><div><span className="section-kicker">GENTLE NUDGES, YOUR WAY</span><h2>Health preferences</h2></div></div>
          {!preferences ? <p>Reminder preferences are unavailable right now.</p> : <form className="profile-preferences-form" onSubmit={savePreferences}>
            <label className="profile-preference-row"><span><strong>Period reminders</strong><small>Only when your cycle history supports an estimate.</small></span><input type="checkbox" checked={preferences.periodRemindersEnabled} onChange={(e)=>updatePreference('periodRemindersEnabled',e.target.checked)}/></label>
            {preferences.periodRemindersEnabled && <fieldset className="profile-period-days"><legend>Remind me before an estimated period</legend>{[1,2,3,5].map((day)=><label key={day}><input type="checkbox" checked={preferences.periodReminderDays.includes(day)} disabled={preferences.periodReminderDays.length===1&&preferences.periodReminderDays.includes(day)} onChange={(e)=>updatePreference('periodReminderDays',e.target.checked?[...preferences.periodReminderDays,day].sort((a,b)=>a-b):preferences.periodReminderDays.filter((value)=>value!==day))}/>{day} {day===1?'day':'days'}</label>)}</fieldset>}
            <label className="profile-preference-row"><span><strong>Daily symptom reminder</strong><small>A private in-app invitation to log how you feel.</small></span><input type="checkbox" checked={preferences.symptomRemindersEnabled} onChange={(e)=>updatePreference('symptomRemindersEnabled',e.target.checked)}/></label>
            <label className="profile-preference-row"><span><strong>Health check-in reminder</strong><small>A daily in-app invitation to review your health notes.</small></span><input type="checkbox" checked={preferences.checkInRemindersEnabled} onChange={(e)=>updatePreference('checkInRemindersEnabled',e.target.checked)}/></label>
            <div className="profile-preference-time"><label htmlFor="profile-reminder-time">Preferred reminder time</label><input id="profile-reminder-time" type="time" value={preferences.reminderTime} onChange={(e)=>updatePreference('reminderTime',e.target.value)}/></div>
            <label className="profile-control profile-timezone"><span>Preferred time zone</span><select value={preferences.timeZone} onChange={(e)=>updatePreference('timeZone',e.target.value)}>{TIME_ZONES.map((zone)=><option key={zone} value={zone}>{zone.replaceAll('_',' ')}</option>)}</select></label>
            <button className="button" type="submit" disabled={busy==='preferences'}>{busy==='preferences'?'Saving…':'Save reminder preferences'} <Check size={17}/></button>
          </form>}
        </section>

        <section className="profile-section-card">
          <div className="profile-section-heading"><span className="profile-section-icon"><ShieldCheck size={20}/></span><div><span className="section-kicker">YOUR ACCOUNT, KEPT SAFE</span><h2>Account security</h2></div></div>
          <div className="profile-security-copy"><ShieldCheck size={18}/><p>Your account uses an HTTP-only session cookie. Passwords are hashed before storage. Changing your password signs out existing sessions.</p></div>
          <form className="profile-password-form" onSubmit={changePassword}>
            <label className="profile-control"><span>Current password</span><input type="password" autoComplete="current-password" required maxLength={72} value={passwordForm.currentPassword} onChange={(e)=>setPasswordForm({...passwordForm,currentPassword:e.target.value})}/></label>
            <label className="profile-control"><span>New password</span><input type="password" autoComplete="new-password" required minLength={10} maxLength={72} value={passwordForm.newPassword} onChange={(e)=>setPasswordForm({...passwordForm,newPassword:e.target.value})}/><small>Use 10–72 characters. You’ll be asked to sign in again.</small></label>
            <button className="button" type="submit" disabled={busy==='password'}><KeyRound size={17}/>{busy==='password'?'Updating…':'Change password'}</button>
          </form>
        </section>

        <section className="profile-section-card profile-privacy-card">
          <div className="profile-section-heading"><span className="profile-section-icon"><ShieldCheck size={20}/></span><div><span className="section-kicker">YOUR INFORMATION BELONGS TO YOU</span><h2>Privacy &amp; data</h2></div></div>
          <p>BloomHer stores the profile details and health records you choose to save, including cycle dates, symptom logs, screening summaries, reminders, and (if you use it) chat history. Export a copy at any time.</p>
          <div className="profile-privacy-actions"><button className="button profile-export-button" type="button" onClick={downloadData} disabled={busy==='export'}><Download size={17}/>{busy==='export'?'Preparing…':'Download my data'}</button><button className="logout-button" type="button" onClick={signOut} disabled={busy==='logout'}><LogOut size={17}/>{busy==='logout'?'Signing out…':'Sign out'}</button></div>
          <div className="profile-delete-panel"><div><strong>Permanently delete account</strong><p>This requires your current password and confirmation. Your account and associated health records will be deleted together.</p></div><button className="profile-delete-open" type="button" onClick={()=>{setDeleteOpen(true);setDeleteForm({currentPassword:'',confirmation:''});setError('');}}><Trash2 size={17}/>Delete account</button></div>
        </section>
      </>}
      <footer className="cycle-page-footer"><span>BloomHer · Your Health, Your Bloom.</span><span>Health tools provide education, not a diagnosis or replacement for professional care.</span></footer>
    </section>
    {deleteOpen && <div className="cycle-modal-backdrop profile-delete-backdrop"><section className="cycle-confirm-dialog profile-delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="account-delete-title"><div className="confirm-flower"><Trash2 size={21}/></div><h2 id="account-delete-title">Delete your BloomHer account?</h2><p>This permanently deletes your profile, cycle and symptom records, screening history, reminders, and chat history. This cannot be undone.</p><form onSubmit={confirmDeleteAccount}><label className="profile-control"><span>Current password</span><input type="password" required maxLength={72} autoComplete="current-password" value={deleteForm.currentPassword} onChange={(e)=>setDeleteForm({...deleteForm,currentPassword:e.target.value})}/></label><label className="profile-control"><span>Type DELETE MY ACCOUNT to confirm</span><input required value={deleteForm.confirmation} onChange={(e)=>setDeleteForm({...deleteForm,confirmation:e.target.value})}/></label>{error && <div className="cycle-alert" role="alert">{error}</div>}<div className="confirm-actions"><button className="cycle-cancel-button" type="button" onClick={()=>setDeleteOpen(false)} disabled={busy==='delete'}>Keep my account</button><button className="button profile-danger-button" type="submit" disabled={busy==='delete'||deleteForm.confirmation!=='DELETE MY ACCOUNT'}>{busy==='delete'?'Deleting…':'Permanently delete'}</button></div></form></section></div>}
  </main>;
}

function HealthMetric({ label, value, detail, icon }) {
  return <article className="health-metric"><span className="health-metric-icon">{icon}</span><span className="health-metric-label">{label}</span><strong>{value}</strong>{detail && <small>{detail}</small>}</article>;
}
