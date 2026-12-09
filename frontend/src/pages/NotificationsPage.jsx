import { Bell, CalendarHeart, Check, Clock3, Flower2, HeartPulse, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Brand from '../components/Brand.jsx';
import AIAssistantNavLink from '../components/AIAssistantNavLink.jsx';
import { getApiError } from '../services/api.js';
import { deleteNotification, fetchNotificationPreferences, fetchNotifications, markAllNotificationsRead, markNotificationRead, saveNotificationPreferences } from '../services/notificationService.js';

const TYPE_ICON = { period: CalendarHeart, symptom: HeartPulse, 'check-in': Flower2 };
const DAYS = [1, 2, 3, 5];
const TIME_ZONES = ['UTC', ...(Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone').filter((zone) => zone !== 'UTC') : ['Asia/Kolkata', 'America/New_York', 'Europe/London'])];

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [preferences, setPreferences] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [feed, settings] = await Promise.all([fetchNotifications(), fetchNotificationPreferences()]);
      setNotifications(feed.notifications); setUnreadCount(feed.unreadCount); setPreferences(settings);
    } catch (e) { setError(getApiError(e)); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function changePreference(key, value) {
    const next = { ...preferences, [key]: value };
    setPreferences(next); setSaving(true); setError(''); setSuccess('');
    try { setPreferences(await saveNotificationPreferences(next)); setSuccess('Your reminder preferences have been saved.'); await refreshFeed(); }
    catch (e) { setError(getApiError(e)); await load(); }
    finally { setSaving(false); }
  }
  async function refreshFeed() {
    const feed = await fetchNotifications(); setNotifications(feed.notifications); setUnreadCount(feed.unreadCount);
  }
  async function markRead(id) {
    try { await markNotificationRead(id); await refreshFeed(); } catch (e) { setError(getApiError(e)); }
  }
  async function markAllRead() {
    try { await markAllNotificationsRead(); await refreshFeed(); } catch (e) { setError(getApiError(e)); }
  }
  async function remove(id) {
    try { await deleteNotification(id); await refreshFeed(); } catch (e) { setError(getApiError(e)); }
  }
  function toggleLead(day) {
    const removingLastLead = preferences.periodReminderDays.includes(day) && preferences.periodReminderDays.length === 1;
    if (removingLastLead) return;
    const days = preferences.periodReminderDays.includes(day)
      ? preferences.periodReminderDays.filter((item) => item !== day)
      : [...preferences.periodReminderDays, day].sort((a, b) => a - b);
    void changePreference('periodReminderDays', days);
  }

  return <main className="cycle-page notifications-page">
    <header className="cycle-topbar"><Brand /><nav className="cycle-topnav" aria-label="Account navigation"><Link to="/cycles">Cycle tracker</Link><Link to="/symptoms">Symptoms</Link><Link to="/assessment">PCOS assessment</Link><AIAssistantNavLink/><Link to="/profile">My profile</Link></nav></header>
    <div className="cycle-page-shell notification-shell">
      <section className="cycle-page-title"><div><div className="section-kicker">GENTLE NUDGES, ON YOUR TERMS</div><h1>Your reminders<span>.</span></h1><p>Private in-app reminders to help you stay connected to the health patterns you choose to track.</p></div><div className="notification-title-icon"><Bell size={22}/></div></section>
      {error && <div className="cycle-alert" role="alert">{error}</div>}{success && <div className="cycle-success" role="status">{success}</div>}
      {loading || !preferences ? <div className="cycle-loading" role="status"><span className="loading-petal"/> Loading your reminders…</div> : <div className="notification-layout">
        <section className="notification-feed cycle-card" aria-labelledby="notification-feed-heading">
          <div className="notification-card-heading"><div><div className="section-kicker">YOUR PRIVATE INBOX</div><h2 id="notification-feed-heading">Notifications</h2><p>{unreadCount ? `${unreadCount} unread reminder${unreadCount === 1 ? '' : 's'}` : 'You are all caught up.'}</p></div>{unreadCount > 0 && <button className="notification-mark-all" type="button" onClick={markAllRead}><Check size={16}/> Mark all read</button>}</div>
          {notifications.length === 0 ? <div className="notification-empty"><span><Flower2 size={25}/></span><h3>A little breathing room.</h3><p>New reminders will appear here when they are due. Period dates are estimates based on your logged history.</p><Link to="/cycles">Visit your cycle tracker</Link></div> : <div className="notification-list">{notifications.map((item) => { const Icon = TYPE_ICON[item.type] || Bell; return <article className={`notification-item ${item.read ? 'is-read' : 'is-unread'}`} key={item.id}><span className="notification-item-icon"><Icon size={19}/></span><div className="notification-item-content"><div className="notification-item-top"><h3>{item.title}</h3>{!item.read && <span className="notification-unread-dot" aria-label="Unread"/>}</div><p>{item.message}</p><time dateTime={item.scheduledFor}><Clock3 size={13}/>{new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(new Date(item.scheduledFor))}</time></div><div className="notification-item-actions">{!item.read && <button type="button" aria-label={`Mark ${item.title} as read`} onClick={()=>markRead(item.id)}><Check size={17}/></button>}<button type="button" aria-label={`Delete ${item.title}`} onClick={()=>remove(item.id)}><Trash2 size={17}/></button></div></article>; })}</div>}
        </section>
        <section className="notification-preferences cycle-card" aria-labelledby="notification-preferences-heading">
          <div className="section-kicker">MAKE IT YOURS</div><h2 id="notification-preferences-heading">Reminder settings</h2><p className="notification-settings-intro">Choose which in-app nudges feel helpful. You can change these anytime.</p>
          <PreferenceToggle title="Estimated period reminders" description="Uses your logged cycles when there are at least two complete intervals." checked={preferences.periodRemindersEnabled} onChange={(v)=>changePreference('periodRemindersEnabled',v)}/>
          {preferences.periodRemindersEnabled && <fieldset className="reminder-days"><legend>Remind me before the estimate</legend>{DAYS.map(day=><label key={day}><input type="checkbox" checked={preferences.periodReminderDays.includes(day)} onChange={()=>toggleLead(day)}/><span>{day} {day===1?'day':'days'} before</span></label>)}</fieldset>}
          <PreferenceToggle title="Daily symptom reminder" description="A gentle invitation to record how you are feeling." checked={preferences.symptomRemindersEnabled} onChange={(v)=>changePreference('symptomRemindersEnabled',v)}/>
          <PreferenceToggle title="Health check-in reminder" description="A daily nudge to review your notes and questions." checked={preferences.checkInRemindersEnabled} onChange={(v)=>changePreference('checkInRemindersEnabled',v)}/>
          <div className="reminder-time-row"><label htmlFor="reminder-time">Preferred local time</label><input id="reminder-time" type="time" value={preferences.reminderTime} onChange={e=>changePreference('reminderTime',e.target.value)} disabled={saving}/></div>
          <label className="reminder-zone-field" htmlFor="reminder-zone">Preferred time zone<select id="reminder-zone" value={preferences.timeZone} disabled={saving} onChange={e=>changePreference('timeZone',e.target.value)}>{TIME_ZONES.map((zone)=><option key={zone} value={zone}>{zone.replaceAll('_',' ')}</option>)}</select></label>
          <div className="notification-safety"><Bell size={17}/><span>Reminders appear inside BloomHer when due. Browser-closed delivery is not enabled. Period dates are estimates, never guarantees.</span></div>
        </section>
      </div>}
      <footer className="cycle-page-footer"><span>BloomHer · Your Health, Your Bloom.</span><span>Your health information stays private to your account.</span></footer>
    </div>
  </main>;
}

function PreferenceToggle({ title, description, checked, onChange }) {
  return <label className="preference-toggle"><span><strong>{title}</strong><small>{description}</small></span><input type="checkbox" checked={checked} onChange={e=>onChange(e.target.checked)}/></label>;
}
