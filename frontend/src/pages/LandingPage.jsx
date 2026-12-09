import { ArrowDown, ArrowRight, ArrowUpRight, Flower2, Heart, Menu, ShieldCheck, Sparkles, Sprout, Waves, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Brand from '../components/Brand.jsx';
import NotificationBell from '../components/NotificationBell.jsx';
import AIAssistantNavLink from '../components/AIAssistantNavLink.jsx';

const features = [
  { icon: Waves, title: 'Cycle, understood', text: 'Notice your patterns over time with flexible tracking that follows your body, not a one-size-fits-all calendar.', tone: 'blossom' },
  { icon: Heart, title: 'Your whole picture', text: 'Connect symptoms and cycle history in one calm, private space, so your notes are easier to understand.', tone: 'berry' },
  { icon: Sprout, title: 'Learn with confidence', text: 'Explore clear, thoughtful wellness resources designed to support better conversations about your health.', tone: 'leaf' },
];

function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user } = useAuth();
  const closeMenu = () => setMenuOpen(false);
  return <div className="site-shell">
    <header className="topbar">
      <Brand to="/" label="BloomHer home" />
      <button className="menu-toggle" aria-label={menuOpen ? 'Close menu' : 'Open menu'} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X /> : <Menu />}</button>
      <nav className={menuOpen ? 'nav-links open' : 'nav-links'} aria-label="Main navigation">
        <a href="#about" onClick={closeMenu}>About</a><a href="#features" onClick={closeMenu}>Features</a><a href="#how-it-works" onClick={closeMenu}>How it works</a>
        <div className="nav-actions">{user && <><Link className="login-link" to="/cycles" onClick={closeMenu}>Cycle tracker</Link><Link className="login-link" to="/assessment" onClick={closeMenu}>PCOS assessment</Link><AIAssistantNavLink/><NotificationBell /></>}<Link className="login-link" to={user ? '/profile' : '/login'} onClick={closeMenu}>{user ? 'My profile' : 'Log in'}</Link><Link className="button button-small" to={user ? '/cycles' : '/signup'} onClick={closeMenu}>{user ? 'Track cycle' : 'Get started'} <ArrowUpRight size={15} /></Link></div>
      </nav>
    </header>

    <main>
      <section className="hero section-wrap" id="home">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-dot" /> A gentler way to know your body</div>
          <h1>Your health,<br />in a <span>gentler light.</span></h1>
          <p className="hero-intro">Make space for the patterns, questions, and small things your body is telling you. Your health journey deserves care, clarity, and a little more understanding.</p>
          <div className="hero-actions"><Link className="button" to={user ? '/profile' : '/signup'}>Explore your health <ArrowRight size={17} /></Link><a className="text-link" href="#about">Discover BloomHer <ArrowDown size={15} /></a></div>
          <div className="hero-note"><ShieldCheck size={17} /><span>Your health information deserves thoughtful care.</span></div>
        </div>
        <div className="hero-art" aria-label="Illustration of a cherry blossom in spring" role="img">
          <div className="art-wash wash-one" /><div className="art-wash wash-two" />
          <div className="orbit orbit-one" /><div className="orbit orbit-two" />
          <div className="flower"><i /><i /><i /><i /><i /><b /></div>
          <div className="art-spark spark-a"><Sparkles size={16} /></div><div className="art-spark spark-b" aria-hidden="true">✿</div>
          <div className="blossom-sprig sprig-one" aria-hidden="true"><i /><i /><i /><b /></div>
          <div className="blossom-sprig sprig-two" aria-hidden="true"><i /><i /><i /><b /></div>
          <div className="float-card card-cycle"><span className="mini-icon"><Waves size={16} /></span><span><small>Your rhythm</small><strong>Uniquely yours</strong></span></div>
          <div className="float-card card-care"><span className="care-heart"><Heart size={16} fill="currentColor" /></span><span><small>A little reminder</small><strong>Listen with kindness</strong></span></div>
          <div className="art-caption">A space to feel more at home in your body.</div>
        </div>
      </section>

      <section className="trust-strip"><div className="section-wrap trust-inner"><span>ROOTED IN WHAT MATTERS</span><div><ShieldCheck size={17} /> Private by design</div><div><Heart size={17} /> Made with empathy</div><div><Sparkles size={17} /> Grounded in education</div></div></section>

      <section className="intro section-wrap" id="about"><div className="section-kicker">A MORE PERSONAL PERSPECTIVE</div><div className="intro-grid"><h2>Because understanding yourself is a form of <span>self-care.</span></h2><div className="intro-copy"><p>Women’s health can feel complicated to navigate. BloomHer brings your cycle notes, symptom tracking, and trusted learning into one thoughtfully designed place.</p><p>It’s a companion for noticing and learning—so you can feel more prepared for the conversations that matter.</p><a className="underlined-link" href="#how-it-works">A little more about us <ArrowRight size={16} /></a></div></div></section>

      <section className="features-section" id="features"><div className="section-wrap"><div className="section-heading"><div><div className="section-kicker">A LITTLE MORE CLARITY</div><h2>Care that meets you <span>where you are.</span></h2></div><p>Small, considered tools to help you notice your patterns and make sense of your health over time.</p></div><div className="feature-grid">{features.map(({ icon: Icon, title, text, tone }, index) => <article className="feature-card" key={title}><div className={`feature-icon ${tone}`}><Icon size={21} /></div><div className="feature-number">0{index + 1}</div><h3>{title}</h3><p>{text}</p><a href="#get-started" aria-label={`Explore ${title}`}><ArrowUpRight size={18} /></a></article>)}</div></div></section>

      <section className="how-section section-wrap" id="how-it-works"><div className="how-art"><div className="how-circle"><div className="how-inner"><Heart size={34} /><span>your body,<br />your story</span></div></div><span className="how-spark">✳</span></div><div className="how-copy"><div className="section-kicker">A JOURNEY AT YOUR PACE</div><h2>Start with what you <span>notice.</span></h2><p>There’s no perfect way to begin. Add a cycle date, jot down how you feel, or simply explore. Over time, your own notes can help you see what’s changing and what questions you want to ask.</p><div className="steps"><div><span>01</span><p><strong>Make it yours</strong><small>Choose what you’d like to track.</small></p></div><div><span>02</span><p><strong>Notice your patterns</strong><small>Your history stays yours to explore.</small></p></div><div><span>03</span><p><strong>Feel more prepared</strong><small>Bring your questions to a care professional.</small></p></div></div></div></section>

      <section className="awareness"><div className="awareness-inner section-wrap"><div className="awareness-icon"><Sprout size={25} /></div><div><div className="section-kicker">AWARENESS OPENS DOORS</div><h2>Let’s make room for better conversations about PCOS.</h2><p>Polycystic ovary syndrome can look different from person to person. Learning about common signs is one way to feel more informed—and a healthcare professional can help you understand what they mean for you.</p><a href="#get-started" className="awareness-link">Explore the learning library <ArrowRight size={16} /></a></div><div className="awareness-flower" aria-hidden="true">✿</div></div></section>

      <section className="cta-section section-wrap" id="get-started"><div className="cta-card"><div className="cta-deco" aria-hidden="true">✿</div><div className="section-kicker">YOUR STORY, YOUR PACE</div><h2>A little more connected<br />to <span>yourself.</span></h2><p>Begin with a gentle first step. Your health journey is yours to shape.</p><Link className="button button-light" to={user ? '/profile' : '/signup'}>{user ? 'Open your profile' : 'Create your account'} <ArrowRight size={17} /></Link><small>Educational support, not a substitute for professional medical care.</small></div></section>
    </main>

    <footer className="footer"><div className="section-wrap footer-main"><Brand to="/" label="BloomHer home" /><p>A more thoughtful space for women’s health.</p><nav><a href="#about">About</a><a href="#features">Features</a><a href="#how-it-works">How it works</a><Link to="/signup">Create account</Link></nav></div><div className="section-wrap footer-bottom"><span>© 2026 BloomHer</span><span>For education and awareness. Not medical advice or a diagnosis.</span></div></footer>
  </div>;
}

export default LandingPage;
