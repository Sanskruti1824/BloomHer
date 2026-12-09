import { ArrowRight, Flower2, Info, Plus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Brand from '../components/Brand.jsx';
import NotificationBell from '../components/NotificationBell.jsx';
import AIAssistantNavLink from '../components/AIAssistantNavLink.jsx';
import CycleCalendar from '../components/CycleCalendar.jsx';
import CycleForm from '../components/CycleForm.jsx';
import CycleHistory from '../components/CycleHistory.jsx';
import CycleSummary from '../components/CycleSummary.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { createCycle, deleteCycle, fetchCycles, updateCycle } from '../services/cycleService.js';
import { getApiError } from '../services/api.js';

const EMPTY_SUMMARY = { averageCycleLengthDays: null, cycleIntervalsCount: 0, nextPeriodDate: null, nextPeriodIsEstimate: false };

export default function CycleTrackerPage() {
  const { user } = useAuth();
  const [cycles, setCycles] = useState([]);
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editingCycle, setEditingCycle] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadCycles = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      const data = await fetchCycles();
      setCycles(data.cycles);
      setSummary(data.summary);
      if (data.cycles.length === 0) setFormOpen(true);
      setError('');
      return data;
    } catch (requestError) {
      setError(getApiError(requestError));
      return null;
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useEffect(() => { loadCycles(); }, [loadCycles]);

  function beginNewRecord() {
    setEditingCycle(null);
    setSuccess('');
    setError('');
    setFormOpen(true);
  }

  function beginEdit(cycle) {
    setEditingCycle(cycle);
    setSuccess('');
    setError('');
    setFormOpen(true);
  }

  async function saveRecord(record) {
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      if (editingCycle) {
        await updateCycle(editingCycle.id, record);
        setSuccess('Your period record has been updated.');
      } else {
        await createCycle(record);
        setSuccess('Your period has been added to your history.');
      }
      setEditingCycle(null);
      setFormOpen(false);
      await loadCycles(false);
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    setSuccess('');
    try {
      await deleteCycle(deleteTarget.id);
      setDeleteTarget(null);
      setSuccess('The period record has been deleted.');
      await loadCycles(false);
    } catch (requestError) {
      setError(getApiError(requestError));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  function cancelForm() {
    setEditingCycle(null);
    setFormOpen(false);
    setError('');
  }

  return <main className="cycle-page">
    <header className="cycle-topbar"><Brand /><nav className="cycle-topnav" aria-label="Account navigation"><Link className="cycle-nav-active" to="/cycles">Cycle tracker</Link><Link to="/symptoms">Symptoms</Link><Link to="/assessment">PCOS assessment</Link><AIAssistantNavLink/><NotificationBell/><Link to="/profile">My profile</Link></nav></header>
    <div className="cycle-page-shell">
      <section className="cycle-page-title"><div><div className="section-kicker">YOUR BODY, YOUR RHYTHM</div><h1>Cycle tracker<span>.</span></h1><p>A calm place to keep your period dates and notice your own patterns over time.</p></div><button className="button cycle-add-button" type="button" onClick={beginNewRecord}><Plus size={17} /> Log a period</button></section>
      {error && <div className="cycle-alert cycle-page-alert" role="alert">{error}</div>}
      {success && <div className="cycle-success" role="status">{success}</div>}
      {loading ? <div className="cycle-loading" role="status"><span className="loading-petal" /> Loading your cycle history…</div> : <>
        <CycleSummary cycles={cycles} summary={summary} />
        <div className="cycle-dashboard-grid">
          <div className="cycle-main-column">
            {formOpen ? <CycleForm key={editingCycle?.id || 'new-period'} cycles={cycles} initialCycle={editingCycle} onSave={saveRecord} onCancel={cancelForm} submitting={submitting} /> : <button className="cycle-add-panel" type="button" onClick={beginNewRecord}><span className="cycle-add-panel-icon"><Plus size={20} /></span><span><strong>Log another period</strong><small>Add the first and last day to your timeline.</small></span><ArrowRight size={17} /></button>}
            <CycleHistory cycles={cycles} onEdit={beginEdit} onDelete={setDeleteTarget} />
          </div>
          <aside className="cycle-side-column"><CycleCalendar cycles={cycles} /><section className="cycle-guidance"><div className="guidance-icon"><Info size={17} /></div><div><h2>About cycle estimates</h2><p>Cycle length is counted from one period start to the next. Your personal average needs at least two complete intervals. Any future date is an estimate; cycles naturally vary and this tracker is not medical advice.</p></div></section></aside>
        </div>
      </>}
      <footer className="cycle-page-footer"><span>Signed in as {user?.email}</span><span>For education and awareness. Not a diagnosis or medical advice.</span></footer>
    </div>

    {deleteTarget && <div className="cycle-modal-backdrop" role="presentation"><section className="cycle-confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-cycle-title" aria-describedby="delete-cycle-description"><div className="confirm-flower"><Flower2 size={21} /></div><h2 id="delete-cycle-title">Delete this period record?</h2><p id="delete-cycle-description">This removes the period starting {new Intl.DateTimeFormat(undefined, { month: 'long', day: 'numeric', year: 'numeric' }).format(new Date(`${deleteTarget.periodStartDate}T00:00:00`))} from your history. This can’t be undone.</p><div className="confirm-actions"><button className="cycle-cancel-button" type="button" onClick={() => setDeleteTarget(null)} disabled={deleting}>Keep record</button><button className="button delete-confirm-button" type="button" onClick={confirmDelete} disabled={deleting}>{deleting ? 'Deleting…' : 'Delete period'}</button></div></section></div>}
  </main>;
}
