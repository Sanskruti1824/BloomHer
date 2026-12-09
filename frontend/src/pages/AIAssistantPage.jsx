import { AlertTriangle, Clock3, Flower2, MessageCircle, Plus, Send, ShieldCheck, Trash2, UserRound, X } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Brand from '../components/Brand.jsx';
import AIAssistantNavLink from '../components/AIAssistantNavLink.jsx';
import NotificationBell from '../components/NotificationBell.jsx';
import { getApiError } from '../services/api.js';
import { deleteAIConversation, fetchAIConversation, fetchAIConversations, fetchAIStatus, sendAIMessage } from '../services/aiService.js';

const SUGGESTIONS = [
  'Why might my periods be irregular?',
  'What are common symptoms of PCOS?',
  'How can I understand my menstrual-cycle patterns?',
  'What lifestyle habits support menstrual health?',
  'When should I consult a gynecologist?',
];
const welcome = { id: 'welcome', role: 'assistant', content: 'Hello, I’m BloomHer AI Assistant 🌸 I can share general educational information about menstrual health, cycle tracking, PCOS/PCOD, and symptoms. What would you like to understand today?', createdAt: new Date().toISOString(), isWelcome: true };

function timestamp(value) { return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(value)); }

export default function AIAssistantPage() {
  const [status, setStatus] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([welcome]);
  const [draft, setDraft] = useState('');
  const [personalized, setPersonalized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const transcriptRef = useRef(null);
  const inputRef = useRef(null);

  const loadConversations = useCallback(async () => setConversations(await fetchAIConversations()), []);
  useEffect(() => {
    let active = true;
    Promise.all([fetchAIStatus(), fetchAIConversations()])
      .then(([aiStatus, history]) => { if (active) { setStatus(aiStatus); setConversations(history); } })
      .catch((e) => { if (active) setError(getApiError(e)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  useLayoutEffect(() => {
    const container = transcriptRef.current;
    if (container) container.scrollTop = container.scrollHeight;
  }, [messages, sending]);

  async function openConversation(id) {
    setError(''); setLoading(true);
    try {
      const data = await fetchAIConversation(id);
      setActiveId(data.conversation.id); setMessages(data.messages.length ? data.messages : [welcome]); setDraft('');
    } catch (e) { setError(getApiError(e)); }
    finally { setLoading(false); }
  }

  function startNewConversation() {
    setActiveId(null); setMessages([welcome]); setDraft(''); setError(''); setPersonalized(false); inputRef.current?.focus();
  }

  async function submitMessage(event) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || sending || !status?.configured) return;
    setError(''); setSending(true);
    try {
      const result = await sendAIMessage({ message, ...(activeId ? { conversationId: activeId } : {}), personalizedContext: personalized });
      setActiveId(result.conversation.id);
      setMessages((current) => [...current.filter((item) => !item.isWelcome), ...result.messages]);
      setDraft('');
      await loadConversations();
    } catch (e) { setError(getApiError(e)); }
    finally { setSending(false); inputRef.current?.focus(); }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setError('');
    try {
      await deleteAIConversation(deleteTarget.id);
      setConversations((current) => current.filter((item) => item.id !== deleteTarget.id));
      if (activeId === deleteTarget.id) startNewConversation();
      setDeleteTarget(null);
    } catch (e) { setError(getApiError(e)); setDeleteTarget(null); }
  }

  return <main className="ai-page">
    <header className="cycle-topbar ai-topbar"><Brand/><nav className="cycle-topnav" aria-label="Account navigation"><Link to="/cycles">Cycle tracker</Link><Link to="/symptoms">Symptoms</Link><Link to="/assessment">PCOS assessment</Link><AIAssistantNavLink/><NotificationBell/><Link to="/profile">My profile</Link></nav></header>
    <div className="ai-page-shell">
      <section className="ai-page-heading"><div><span className="section-kicker">A GENTLE PLACE TO ASK</span><h1>BloomHer AI Assistant<span>.</span></h1><p>Explore women's health topics with clear, educational guidance at your own pace.</p></div><div className="ai-heading-flower"><Flower2 size={25}/></div></section>
      <div className="ai-medical-disclaimer" role="note"><ShieldCheck size={18}/><span>BloomHer AI provides educational health information and does not replace professional medical advice, diagnosis, or treatment.</span></div>
      {error && <div className="cycle-alert ai-error" role="alert">{error}<button type="button" onClick={()=>setError('')} aria-label="Dismiss message"><X size={17}/></button></div>}
      <div className="ai-chat-layout">
        <aside className="ai-history-panel" aria-label="Previous conversations"><div className="ai-history-title"><div><span className="section-kicker">YOUR PRIVATE HISTORY</span><h2>Conversations</h2></div><button type="button" className="ai-new-chat" onClick={startNewConversation} aria-label="Start a new conversation"><Plus size={18}/></button></div>
          <button type="button" className={`ai-history-new ${!activeId?'selected':''}`} onClick={startNewConversation}><Plus size={16}/> New conversation</button>
          {loading && !messages.some((item)=>!item.isWelcome) ? <div className="ai-history-loading" role="status">Loading your history…</div> : <div className="ai-history-list">{conversations.map((conversation)=><div className={`ai-history-row ${activeId===conversation.id?'active':''}`} key={conversation.id}><button type="button" onClick={()=>openConversation(conversation.id)}><MessageCircle size={16}/><span>{conversation.title}</span></button><button type="button" aria-label={`Delete conversation ${conversation.title}`} onClick={()=>setDeleteTarget(conversation)}><Trash2 size={15}/></button></div>)}</div>}
          <p className="ai-history-privacy">Your chat history is private to your account. Delete any conversation whenever you like.</p>
        </aside>
        <section className="ai-chat-card" aria-label="Chat with BloomHer AI Assistant">
          <header className="ai-chat-header"><span className="ai-avatar"><Flower2 size={21}/></span><div><h2>BloomHer AI Assistant <span aria-hidden="true">🌸</span></h2><p><span className={`ai-status-dot ${status?.configured?'ready':''}`}/>{status?.configured?'Ready to help with general education':'Setup required to enable replies'}</p></div><button className="ai-clear-button" type="button" onClick={()=>{const current=conversations.find((item)=>item.id===activeId);if(current)setDeleteTarget(current);else startNewConversation();}}><Trash2 size={16}/> Clear conversation</button></header>
          {!loading && status && !status.configured && <div className="ai-setup-message" role="status"><AlertTriangle size={19}/><div><strong>Assistant replies are not configured yet.</strong><p>{status.message} Your messages will not be sent or saved until the provider is configured. You can still review previous conversations.</p></div></div>}
          <div className="ai-transcript" ref={transcriptRef} role="log" aria-live="polite" aria-relevant="additions text" aria-label="Conversation messages">
            {messages.map((message)=><ChatBubble key={message.id} message={message}/>)}
            {sending && <div className="ai-message-row assistant"><span className="ai-message-avatar"><Flower2 size={16}/></span><div className="ai-typing-bubble" role="status" aria-label="BloomHer AI is responding"><i/><i/><i/></div></div>}
          </div>
          {messages.length <= 1 && status?.configured && <div className="ai-suggestions"><p>Try asking</p>{SUGGESTIONS.map((question)=><button type="button" key={question} onClick={()=>setDraft(question)}>{question}</button>)}</div>}
          <div className="ai-personalization"><label><input type="checkbox" checked={personalized} onChange={(e)=>setPersonalized(e.target.checked)}/><span>Use my BloomHer tracking summaries for this conversation</span></label><small>Off by default. When on, brief cycle statistics, symptom frequencies, and your latest screening finding titles are sent to OpenAI with your chat. Names, email, notes, and passwords are never included.</small></div>
          <form className="ai-composer" onSubmit={submitMessage}><label className="sr-only" htmlFor="ai-message">Your question</label><textarea id="ai-message" ref={inputRef} maxLength={2000} rows={2} value={draft} onChange={(e)=>setDraft(e.target.value)} placeholder={status?.configured?'Ask a health question…':'Replies are unavailable until setup is complete'} disabled={!status?.configured||sending} onKeyDown={(e)=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();e.currentTarget.form?.requestSubmit()}}}/><button className="button ai-send-button" type="submit" disabled={!status?.configured||sending||!draft.trim()} aria-label="Send message">{sending?<span className="ai-send-spinner"/>:<Send size={18}/>}</button></form>
          <div className="ai-chat-footer"><span>Messages are stored in your BloomHer chat history and sent to OpenAI to generate replies. Avoid sharing identifying details.</span><span>{draft.length}/2000</span></div>
        </section>
      </div>
      <footer className="cycle-page-footer"><span>BloomHer · Your Health, Your Bloom.</span><span>For persistent or concerning symptoms, please consult a qualified healthcare professional.</span></footer>
    </div>
    {deleteTarget && <div className="cycle-modal-backdrop"><section className="cycle-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="ai-delete-title"><div className="confirm-flower"><Trash2 size={21}/></div><h2 id="ai-delete-title">Delete this conversation?</h2><p>All messages in “{deleteTarget.title}” will be permanently removed from your BloomHer history.</p><div className="confirm-actions"><button className="cycle-cancel-button" type="button" onClick={()=>setDeleteTarget(null)}>Keep conversation</button><button className="button profile-danger-button" type="button" onClick={confirmDelete}>Delete conversation</button></div></section></div>}
  </main>;
}

function ChatBubble({ message }) {
  const userMessage = message.role === 'user';
  return <article className={`ai-message-row ${userMessage?'user':'assistant'}`}><span className="ai-message-avatar">{userMessage?<UserRound size={16}/>:<Flower2 size={16}/>}</span><div className="ai-message-content"><div className="ai-message-label">{userMessage?'You':'BloomHer AI'}{message.isWelcome&&<span> · Welcome</span>}</div><div className="ai-message-bubble">{message.content}</div><time dateTime={message.createdAt}><Clock3 size={12}/>{timestamp(message.createdAt)}</time></div></article>;
}
