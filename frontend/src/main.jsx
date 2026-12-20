import React, { useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowRight, BadgeCheck, BookOpen, Bot, Check, ChevronDown, CircleHelp, ClipboardList, Download, FileText, Globe2, Home, Languages, LockKeyhole, Mic, Pause, Play, RotateCcw, ShieldCheck, Sparkles, Volume2, WalletCards, Waypoints, X } from 'lucide-react';
import './styles.css';

const schemes = [
  { id:'eshram', kind:'registration', name:'e-Shram registration', hindi:'ई-श्रम पंजीकरण', status:'eligible', icon:'🛠️', color:'teal', source:'https://www.eshram.gov.in/faqs', verified:'20 Dec 2026', copy:'You appear eligible to register as an unorganised worker.', reasons:[['pass','Unorganised worker'],['pass','Age 16–59'],['pass','Not an EPFO / ESIC member']], docs:['Aadhaar card','Aadhaar-linked mobile number','Bank account details'], where:'Nearest CSC or eshram.gov.in', priority:'Start here' },
  { id:'pm-sym', kind:'benefit', name:'PM-SYM pension', hindi:'प्रधानमंत्री श्रम योगी मानधन', status:'eligible', icon:'🌱', color:'blue', source:'https://www.labour.gov.in/offerings/schemes-and-services/details/pm-sym-QTOzATMtQWa', verified:'20 Dec 2026', copy:'You appear to meet the joining conditions for PM-SYM.', reasons:[['pass','Age 18–40'],['pass','Monthly income ₹15,000 or less'],['pass','Unorganised worker'],['pass','No EPFO / ESIC / NPS cover']], docs:['Aadhaar card','Savings bank / Jan-Dhan passbook','Mobile phone'], where:'Nearest Common Service Centre', priority:'High value' },
  { id:'scholarship', kind:'benefit', name:'Post-matric scholarship', hindi:'पोस्ट-मैट्रिक छात्रवृत्ति', status:'near_miss', icon:'🎓', color:'violet', source:'https://scholarships.gov.in/faq', verified:'Pending Karnataka review', copy:'A family income certificate could unlock this scholarship route.', reasons:[['pass','Student is in post-matric education'],['pass','OBC category recorded'],['fail','Annual family income ₹2,52,000 vs ₹2,50,000 demo threshold']], docs:['Income certificate','Category certificate','Bonafide certificate'], where:'College scholarship office / NSP', priority:'Unlock with certificate' }
];

const demoMessages = [
  { from:'haq', text:'Namaste. I’m Haq. I can help you check government schemes using only the facts you choose to share. Nothing is sent anywhere unless you tap Share.', time:'10:42' },
  { from:'user', text:'Main construction ka kaam karta hoon. Meri age chaubees saal hai.', time:'10:43' },
  { from:'haq', text:'You said you are 24 years old and work in construction. Is that correct?', time:'10:43', confirm:true },
  { from:'user', text:'Haan, bilkul.', time:'10:43' },
  { from:'haq', text:'What is your monthly income? You can say it in rupees, for example “dedh lakh yearly” or “chaudah hazaar monthly”.', time:'10:44' },
  { from:'user', text:'Meri mahine ki kamai chaudah hazaar hai.', time:'10:44' },
  { from:'haq', text:'You said ₹14,000 per month. Is that correct?', time:'10:44', confirm:true }
];

function Badge({children, tone='neutral'}) { return <span className={`badge badge-${tone}`}>{children}</span> }
function IconButton({children, label, onClick, primary=false}) { return <button className={`icon-button ${primary?'icon-primary':''}`} aria-label={label} title={label} onClick={onClick}>{children}</button> }

function App(){
  const [active, setActive] = useState('overview');
  const [lang, setLang] = useState('EN');
  const [listening, setListening] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState(demoMessages);
  const [showShare, setShowShare] = useState(false);
  const [member, setMember] = useState('Ramesh · self');
  const [expanded, setExpanded] = useState('pm-sym');
  const [activeCard, setActiveCard] = useState('all');

  const filtered = useMemo(() => activeCard === 'all' ? schemes : schemes.filter(s=>s.status===activeCard), [activeCard]);
  const send = () => { if(!input.trim()) return; setMessages([...messages,{from:'user',text:input.trim(),time:'now'},{from:'haq',text:'I heard you. I’ll keep this as a draft fact until you confirm it. For this demo, the next best question is your category.',time:'now'}]); setInput(''); };
  const share = () => setShowShare(true);

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">हक़</div><div><div className="brand-name">Haq</div><div className="brand-sub">Benefits, made clear.</div></div></div>
      <div className="privacy-pill"><LockKeyhole size={14}/> Local-first session</div>
      <nav>
        <button className={active==='overview'?'nav-item active':'nav-item'} onClick={()=>setActive('overview')}><Home size={18}/> Overview</button>
        <button className={active==='conversation'?'nav-item active':'nav-item'} onClick={()=>setActive('conversation')}><Bot size={18}/> Conversation <span className="nav-dot"/></button>
        <button className={active==='household'?'nav-item active':'nav-item'} onClick={()=>setActive('household')}><Waypoints size={18}/> Household</button>
        <button className={active==='sources'?'nav-item active':'nav-item'} onClick={()=>setActive('sources')}><BookOpen size={18}/> Sources & rules</button>
      </nav>
      <div className="sidebar-bottom"><div className="helper-card"><div className="helper-icon"><ShieldCheck size={18}/></div><div><strong>Guidance, not a decision</strong><p>Always verify with the official authority.</p></div></div><div className="profile-row"><div className="avatar">RK</div><div><strong>Demo session</strong><span>Helper mode</span></div><ChevronDown size={16}/></div></div>
    </aside>
    <main className="main">
      <header className="topbar"><div className="crumb"><span>Haq workspace</span><ArrowRight size={14}/><strong>Ramesh’s session</strong></div><div className="top-actions"><Badge tone="success"><span className="live-dot"/> Demo mode</Badge><button className="lang-switch" onClick={()=>setLang(lang==='EN'?'हिं':'EN')}><Languages size={16}/>{lang}</button><IconButton label="Help"><CircleHelp size={18}/></IconButton></div></header>
      <div className="content">
        <section className="hero"><div><div className="eyebrow"><Sparkles size={15}/> VERIFIED BENEFITS NAVIGATOR</div><h1>Make every entitlement<br/><em>easier to reach.</em></h1><p className="hero-copy">A calm, voice-first way to discover what you may qualify for — with every answer tied to a rule you can inspect.</p><div className="hero-actions"><button className="primary-cta" onClick={()=>setActive('conversation')}><Mic size={18}/> Continue with voice <ArrowRight size={17}/></button><button className="secondary-cta" onClick={share}><Download size={17}/> Export summary</button></div></div><div className="hero-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="hero-orb"><div className="orb-glow"/><Mic size={34}/></div><div className="float-tag tag-top"><BadgeCheck size={14}/> Rule verified</div><div className="float-tag tag-bottom"><Volume2 size={14}/> Hindi ready</div></div></section>
        <section className="stat-strip"><div><span className="stat-label">SESSION PROGRESS</span><strong>6 <small>of 8 questions</small></strong></div><div className="progress-wrap"><div className="progress"><span style={{width:'74%'}}/></div><span>74%</span></div><div className="stat-divider"/><div><span className="stat-label">POSSIBLE MATCHES</span><strong>2 <small>for Ramesh</small></strong></div><div className="stat-divider"/><div><span className="stat-label">HOUSEHOLD</span><strong>1 <small>member scanned</small></strong></div></section>
        <section className="workspace-grid">
          <div className="left-column">
            <div className="section-heading"><div><span className="section-kicker">YOUR SESSION</span><h2>What Haq found</h2></div><div className="segmented"><button className={activeCard==='all'?'selected':''} onClick={()=>setActiveCard('all')}>All <b>3</b></button><button className={activeCard==='eligible'?'selected':''} onClick={()=>setActiveCard('eligible')}>Likely <b>2</b></button><button className={activeCard==='near_miss'?'selected':''} onClick={()=>setActiveCard('near_miss')}>Near-miss <b>1</b></button></div></div>
            <div className="scheme-list">{filtered.map(s=><SchemeCard key={s.id} scheme={s} expanded={expanded===s.id} onToggle={()=>setExpanded(expanded===s.id?'':s.id)}/>)}</div>
            <button className="household-banner" onClick={()=>setActive('household')}><div className="banner-icon"><Waypoints size={21}/></div><div><strong>Check someone else at home</strong><span>Find scholarships and support for your family too.</span></div><ArrowRight size={19}/></button>
          </div>
          <aside className="right-column"><Conversation messages={messages} input={input} setInput={setInput} send={send} listening={listening} setListening={setListening}/><div className="roadmap-card"><div className="card-title"><div><span className="section-kicker">YOUR NEXT BEST STEPS</span><h3>A clear path forward</h3></div><Waypoints size={21}/></div><div className="roadmap"><Step number="1" title="Get your Aadhaar-linked mobile ready" meta="For e-Shram · 5 min" done/><Step number="2" title="Visit your nearest CSC" meta="Register + enquire about PM-SYM"/><Step number="3" title="Ask your college for an income certificate" meta="Could unlock scholarship support" last/></div><button className="text-button" onClick={share}>Share this roadmap <ArrowRight size={15}/></button></div></aside>
        </section>
      </div>
    </main>
    {showShare && <div className="modal-backdrop" onClick={()=>setShowShare(false)}><div className="share-modal" onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>setShowShare(false)}><X size={18}/></button><div className="modal-icon"><ClipboardList size={22}/></div><span className="section-kicker">READY TO TAKE WITH YOU</span><h2>Your Haq summary</h2><p>Copy this summary or download it. Nothing is shared until you choose an action.</p><div className="summary-box"><strong>Ramesh · Karnataka</strong><span>2 likely matches · 1 near-miss</span><span>Next: Aadhaar-linked mobile, CSC visit, income certificate</span></div><div className="modal-actions"><button className="secondary-cta" onClick={()=>navigator.clipboard?.writeText('Haq summary: 2 likely matches, 1 near-miss. Next: prepare Aadhaar-linked mobile, visit a CSC, ask college for income certificate.')}>Copy text</button><button className="primary-cta" onClick={()=>window.print()}><Download size={17}/> Download</button></div><small><LockKeyhole size={12}/> User-initiated sharing only</small></div></div>}
  </div>
}

function SchemeCard({scheme,expanded,onToggle}){ return <article className={`scheme-card ${expanded?'expanded':''}`}><div className="scheme-main" onClick={onToggle}><div className={`scheme-icon ${scheme.color}`}>{scheme.icon}</div><div className="scheme-info"><div className="scheme-top"><Badge tone={scheme.status==='near_miss'?'warning':'success'}>{scheme.status==='near_miss'?'NEAR-MISS':'LIKELY MATCH'}</Badge><span className="scheme-kind">{scheme.kind}</span></div><h3>{scheme.name}</h3><p>{scheme.copy}</p><div className="reason-inline">{scheme.reasons.slice(0,2).map(([t,x])=><span key={x}><Check size={14}/>{x}</span>)}{scheme.reasons.length>2&&<span className="more">+{scheme.reasons.length-2} checks</span>}</div></div><div className="scheme-right"><span className="priority">{scheme.priority}</span><ChevronDown size={18} className={expanded?'rotate':''}/></div></div>{expanded&&<div className="scheme-details"><div className="detail-col"><span className="detail-label">WHY THIS RESULT</span>{scheme.reasons.map(([t,x])=><div className={`detail-row ${t}`} key={x}>{t==='pass'?<Check size={15}/>:<CircleHelp size={15}/>}<span>{x}</span></div>)}</div><div className="detail-col"><span className="detail-label">CARRY WITH YOU</span>{scheme.docs.map(d=><div className="detail-row doc" key={d}><FileText size={15}/><span>{d}</span></div>)}<div className="where"><span>Where to go</span><strong>{scheme.where}</strong></div></div><div className="source-line"><BookOpen size={14}/> Official source · verified {scheme.verified}<a href={scheme.source} target="_blank" rel="noreferrer">Open source ↗</a></div></div>}</article> }
function Conversation({messages,input,setInput,send,listening,setListening}){return <div className="conversation-card"><div className="card-title"><div><span className="section-kicker">VOICE ASSISTANT</span><h3>Talk to Haq</h3></div><Badge tone="neutral"><span className="green-dot"/> Listening ready</Badge></div><div className="message-list">{messages.slice(-5).map((m,i)=><div className={`message ${m.from}`} key={i}><div className="message-avatar">{m.from==='haq'?<Bot size={15}/>:<span>R</span>}</div><div><div className="message-bubble">{m.text}{m.confirm&&<div className="confirm-row"><button><Check size={14}/> Yes, correct</button><button><RotateCcw size={14}/> Change</button></div>}</div><span className="message-time">{m.time}</span></div></div>)}</div><div className="composer"><div className="composer-input"><input value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>e.key==='Enter'&&send()} placeholder="Type a reply or tap the mic…"/><IconButton label="Send" onClick={send}><ArrowRight size={17}/></IconButton></div><button className={`mic-button ${listening?'listening':''}`} onClick={()=>setListening(!listening)}>{listening?<Pause size={22}/>:<Mic size={22}/>}<span>{listening?'Listening…':'Tap to speak'}</span></button></div><div className="conversation-foot"><span><ShieldCheck size={14}/> Facts are confirmed before they’re used</span><button><Volume2 size={14}/> Read aloud</button></div></div>}
function Step({number,title,meta,done,last}){return <div className={`step ${last?'last':''}`}><div className={`step-number ${done?'done':''}`}>{done?<Check size={15}/>:number}</div><div><strong>{title}</strong><span>{meta}</span></div></div>}

createRoot(document.getElementById('root')).render(<App/>);
