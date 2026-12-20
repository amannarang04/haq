import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { QRCodeCanvas } from 'qrcode.react';
import { ArrowRight, BadgeCheck, BookOpen, Bot, Check, ChevronDown, CircleHelp, ClipboardList, Download, FileText, Globe2, Home, Languages, LockKeyhole, Mic, Pause, Play, RotateCcw, ShieldCheck, Sparkles, Volume2, WalletCards, Waypoints, X } from 'lucide-react';
import './styles.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';
const schemeCatalog = {
  eshram: { kind:'registration', icon:'🛠️', color:'teal', copy:'The engine checked the registration conditions from the rule file.', where:'Nearest CSC or eshram.gov.in' },
  'pm-sym': { kind:'benefit', icon:'🌱', color:'blue', copy:'The engine checked the joining conditions from the rule file.', where:'Nearest Common Service Centre' },
  scholarship: { kind:'benefit', icon:'🎓', color:'violet', copy:'Central eligibility criteria are sourced; Karnataka application procedure still needs state review.', where:'College scholarship office / NSP' }
};

function Badge({children, tone='neutral'}) { return <span className={`badge badge-${tone}`}>{children}</span> }
function IconButton({children, label, onClick, primary=false}) { return <button className={`icon-button ${primary?'icon-primary':''}`} aria-label={label} title={label} onClick={onClick}>{children}</button> }

function App(){
  const [active, setActive] = useState('overview');
  const [lang, setLang] = useState('EN');
  const [listening, setListening] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([]);
  const [showShare, setShowShare] = useState(false);
  const [expanded, setExpanded] = useState('pm-sym');
  const [activeCard, setActiveCard] = useState('all');
  const [profile, setProfile] = useState({});
  const [results, setResults] = useState([]);
  const [apiState, setApiState] = useState('loading');
  const [sessionId, setSessionId] = useState(null);
  const [actions, setActions] = useState({roadmap:[], unlock_suggestions:[]});
  const [handoff, setHandoff] = useState(null);
  const [whatIfNote, setWhatIfNote] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    fetch(`${API_URL}/session`, { method:'POST' })
      .then(response => response.json())
      .then(payload => { setSessionId(payload.session_id); setMessages([{from:'haq', text:'Namaste. I’m Haq. Tell me what you need help with, and I’ll ask only the questions needed for your session.', time:'now'}]); return fetch(`${API_URL}/session/${payload.session_id}/actions`); })
      .then(response => response.json())
      .then(payload => setActions(payload))
      .catch(() => setSessionId(null));
  }, []);

  useEffect(() => {
    let cancelled = false;
    setApiState('loading');
    fetch(`${API_URL}/evaluate`, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ profile }) })
      .then(response => { if (!response.ok) throw new Error(`Evaluation failed: ${response.status}`); return response.json(); })
      .then(payload => { if (!cancelled) { setResults(payload.results.map(result => ({ ...result, ...(schemeCatalog[result.scheme_id] || {}) }))); setApiState('ready'); } })
      .catch(() => { if (!cancelled) { setResults([]); setApiState('error'); } });
    return () => { cancelled = true; };
  }, [profile]);

  const filtered = useMemo(() => activeCard === 'all' ? results : results.filter(s=>s.status===activeCard), [activeCard, results]);
  const eligibleCount = results.filter(result => result.status === 'eligible').length;
  const nearMissCount = results.filter(result => result.status === 'near_miss').length;
  const applySessionResults = payload => {
    const memberResults = payload?.results?.[0]?.results || [];
    if (memberResults.length) setResults(memberResults.map(result => ({ ...result, ...(schemeCatalog[result.scheme_id] || {}) })));
    if (sessionId) fetch(`${API_URL}/session/${sessionId}/actions`).then(response => response.json()).then(setActions).catch(() => {});
  };
  const submitText = async (text) => {
    text = text.trim();
    if (!text) return;
    setInput('');
    setMessages(previous => [...previous, {from:'user', text, time:'now'}]);
    if (!sessionId) { setMessages(previous => [...previous, {from:'haq',text:'The local session is not ready yet. Please try once more.',time:'now'}]); return; }
    try {
      const response = await fetch(`${API_URL}/session/${sessionId}/text`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({text})});
      const payload = await response.json();
      applySessionResults(payload);
      if (payload.type === 'confirmation_required') setMessages(previous => [...previous, {from:'haq', text:payload.spoken_text, time:'now', confirm:true, fact:payload.fact}]);
      else setMessages(previous => [...previous, {from:'haq', text:lang === 'हिं' ? 'Maine aapka jawab note kar liya. Agla sawaal poochti hoon.' : 'I recorded that answer. I’ll ask the next question.', time:'now'}]);
    } catch { setMessages(previous => [...previous, {from:'haq',text:'I could not reach the local session. Typed fallback is still available after restarting the API.',time:'now'}]); }
  };
  const send = async () => {
    if (!input.trim()) return;
    const text = input;
    setInput('');
    await submitText(text);
  };
  const confirmFact = async (fact, confirmed) => {
    if (!sessionId || !fact) return;
    const response = await fetch(`${API_URL}/session/${sessionId}/confirm`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({fact, confirmed})});
    const payload = await response.json();
    applySessionResults(payload);
    setMessages(previous => [...previous, {from:'haq', text:confirmed ? (lang === 'हिं' ? 'Theek hai, maine ise confirm kar diya.' : 'Confirmed. I’ll use this fact in the rules.') : (lang === 'हिं' ? 'Theek hai, ise dobara poochte hain.' : 'Okay, I’ll ask that again with different wording.'), time:'now'}]);
  };
  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { setMessages(previous => [...previous, {from:'haq', text:'Microphone is unavailable here. You can type your answer instead.', time:'now'}]); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({audio:true});
      const recorder = new MediaRecorder(stream);
      const chunks = [];
      recorder.ondataavailable = event => chunks.push(event.data);
      recorder.onstop = async () => {
        stream.getTracks().forEach(track => track.stop());
        setListening(false);
        const response = await fetch(`${API_URL}/speech/transcribe`, {method:'POST', headers:{'Content-Type':recorder.mimeType, 'X-Language':lang === 'हिं' ? 'hi' : 'en'}, body:new Blob(chunks, {type:recorder.mimeType})});
        const payload = await response.json();
        if (payload.transcript) await submitText(payload.transcript);
        else setMessages(previous => [...previous, {from:'haq', text:'I could not hear that clearly. Please type it or try the mic again.', time:'now'}]);
      };
      setListening(true); recorder.start(); window.setTimeout(() => recorder.stop(), 2500);
    } catch { setListening(false); setMessages(previous => [...previous, {from:'haq', text:'Microphone permission was not available. Typed fallback is ready.', time:'now'}]); }
  };
  const readAloud = text => { if (text && window.speechSynthesis) { window.speechSynthesis.cancel(); const utterance = new SpeechSynthesisUtterance(text); utterance.lang = lang === 'हिं' ? 'hi-IN' : 'en-IN'; window.speechSynthesis.speak(utterance); } };
  const createHandoff = async () => { if (!sessionId) return; const response = await fetch(`${API_URL}/session/${sessionId}/qr`); setHandoff(await response.json()); };
  const runWhatIf = async (fact, value) => { if (!sessionId) return; const response = await fetch(`${API_URL}/session/${sessionId}/what-if`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({fact, value})}); const payload = await response.json(); setResults(payload.results.map(result => ({ ...result, ...(schemeCatalog[result.scheme_id] || {}) }))); setWhatIfNote(`What-if only: ${fact} changed for this preview. Your confirmed profile is unchanged.`); };
  const share = () => setShowShare(true);
  const navigate = target => { setActive(target); setNotice(target === 'conversation' ? 'Conversation is ready. Use the composer or microphone below.' : target === 'household' ? 'Household mode is ready. Add another member from the household card.' : target === 'sources' ? 'Source links and rule metadata are shown below.' : 'Overview is ready.'); };
  const copySummary = async () => { const text = `Haq summary: ${eligibleCount} eligible result(s), ${nearMissCount} near-miss. Next steps are based on confirmed session facts.`; try { await navigator.clipboard.writeText(text); setNotice('Summary copied to clipboard.'); } catch { setNotice('Clipboard permission was unavailable; use Download instead.'); } };

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">हक़</div><div><div className="brand-name">Haq</div><div className="brand-sub">Benefits, made clear.</div></div></div>
      <div className="privacy-pill"><LockKeyhole size={14}/> Local-first session</div>
      <nav>
        <button className={active==='overview'?'nav-item active':'nav-item'} onClick={()=>navigate('overview')}><Home size={18}/> Overview</button>
        <button className={active==='conversation'?'nav-item active':'nav-item'} onClick={()=>navigate('conversation')}><Bot size={18}/> Conversation <span className="nav-dot"/></button>
        <button className={active==='household'?'nav-item active':'nav-item'} onClick={()=>navigate('household')}><Waypoints size={18}/> Household</button>
        <button className={active==='sources'?'nav-item active':'nav-item'} onClick={()=>navigate('sources')}><BookOpen size={18}/> Sources & rules</button>
      </nav>
      <div className="sidebar-bottom"><div className="helper-card"><div className="helper-icon"><ShieldCheck size={18}/></div><div><strong>Guidance, not a decision</strong><p>Always verify with the official authority.</p></div></div><div className="profile-row"><div className="avatar">HQ</div><div><strong>Current session</strong><span>Helper mode</span></div><ChevronDown size={16}/></div></div>
    </aside>
    <main className="main">
      <header className="topbar"><div className="crumb"><span>Haq workspace</span><ArrowRight size={14}/><strong>{active === 'overview' ? 'New session' : active[0].toUpperCase()+active.slice(1)}</strong></div><div className="top-actions"><Badge tone="success"><span className="live-dot"/> Local session</Badge><button className="lang-switch" onClick={()=>{setLang(lang==='EN'?'हिं':'EN');setNotice(lang==='EN'?'Hindi prompts enabled.':'English prompts enabled.')}}><Languages size={16}/>{lang}</button><IconButton label="Help" onClick={()=>setNotice('Haq checks only confirmed facts against reviewable rules. Expand a result to inspect the source.')}><CircleHelp size={18}/></IconButton></div></header>
      <div className="content">
        {notice && <div className="route-panel"><div><span className="section-kicker">{active.toUpperCase()}</span><strong>{notice}</strong></div><button onClick={()=>setNotice('')}><X size={15}/></button></div>}
        {active !== 'overview' && <section className="route-detail"><div className="route-detail-icon">{active === 'conversation' ? <Bot size={22}/> : active === 'household' ? <Waypoints size={22}/> : <BookOpen size={22}/>}</div><div><span className="section-kicker">{active === 'conversation' ? 'LIVE SESSION' : active === 'household' ? 'FAMILY BENEFITS' : 'TRACEABLE RULES'}</span><h2>{active === 'conversation' ? 'Your conversation is ready' : active === 'household' ? 'One conversation, more of the household' : 'Every result has a source trail'}</h2><p>{active === 'conversation' ? 'Speak or type below. Haq keeps unconfirmed facts out of the rules engine.' : active === 'household' ? 'Use the household card below to add a sister, parent or child without collecting names.' : 'Open any result card to inspect conditions, documents, official URL and verification date.'}</p></div></section>}
        <section className="hero"><div><div className="eyebrow"><Sparkles size={15}/> VERIFIED BENEFITS NAVIGATOR</div><h1>Make every entitlement<br/><em>easier to reach.</em></h1><p className="hero-copy">A calm, voice-first way to discover what you may qualify for — with every answer tied to a rule you can inspect.</p><div className="hero-actions"><button className="primary-cta" onClick={()=>setActive('conversation')}><Mic size={18}/> Continue with voice <ArrowRight size={17}/></button><button className="secondary-cta" onClick={share}><Download size={17}/> Export summary</button></div></div><div className="hero-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="hero-orb"><div className="orb-glow"/><Mic size={34}/></div><div className="float-tag tag-top"><BadgeCheck size={14}/> Rule verified</div><div className="float-tag tag-bottom"><Volume2 size={14}/> Hindi ready</div></div></section>
        <section className="stat-strip"><div><span className="stat-label">SESSION PROGRESS</span><strong>{messages.length ? '1' : '0'} <small>conversation started</small></strong></div><div className="progress-wrap"><div className="progress"><span style={{width:messages.length ? '12%' : '0%'}}/></div><span>{messages.length ? '12%' : '0%'}</span></div><div className="stat-divider"/><div><span className="stat-label">ELIGIBILITY RESULTS</span><strong>{eligibleCount} <small>{nearMissCount ? `${nearMissCount} near-miss` : 'eligible so far'}</small></strong></div><div className="stat-divider"/><div><span className="stat-label">HOUSEHOLD</span><strong>1 <small>active member</small></strong></div></section>
        <div className="fact-testbar"><div><span className="section-kicker">SESSION FACTS</span><strong>Use quick entry or speak your answers</strong></div><label>Age<select value={profile.age || ''} onChange={e=>setProfile({...profile, age:e.target.value ? Number(e.target.value) : undefined})}><option value="">Not provided</option><option value="24">24 years</option><option value="17">17 years</option><option value="41">41 years</option></select></label><label>Monthly income<select value={profile.monthly_income || ''} onChange={e=>setProfile({...profile, monthly_income:e.target.value ? Number(e.target.value) : undefined})}><option value="">Not provided</option><option value="14000">₹14,000</option><option value="15000">₹15,000</option><option value="16000">₹16,000</option></select></label><span className={`engine-state ${apiState}`}><span/> {apiState==='ready'?'Rules engine live':apiState==='loading'?'Re-evaluating…':'API unavailable'}</span></div>
        <section className="workspace-grid">
          <div className="left-column">
            <div className="section-heading"><div><span className="section-kicker">YOUR SESSION</span><h2>What Haq found</h2></div><div className="segmented"><button className={activeCard==='all'?'selected':''} onClick={()=>setActiveCard('all')}>All <b>3</b></button><button className={activeCard==='eligible'?'selected':''} onClick={()=>setActiveCard('eligible')}>Likely <b>2</b></button><button className={activeCard==='near_miss'?'selected':''} onClick={()=>setActiveCard('near_miss')}>Near-miss <b>1</b></button></div></div>
            {whatIfNote && <div className="whatif-banner"><Sparkles size={15}/><span>{whatIfNote}</span><button onClick={()=>setWhatIfNote('')}><X size={14}/></button></div>}<div className="scheme-list">{filtered.map(s=><SchemeCard key={s.scheme_id} scheme={s} expanded={expanded===s.scheme_id} onToggle={()=>setExpanded(expanded===s.scheme_id?'':s.scheme_id)} onWhatIf={runWhatIf}/>)}</div>
            <button className="household-banner" onClick={()=>setActive('household')}><div className="banner-icon"><Waypoints size={21}/></div><div><strong>Check someone else at home</strong><span>Find scholarships and support for your family too.</span></div><ArrowRight size={19}/></button>
          </div>
          <aside className="right-column"><Conversation messages={messages} input={input} setInput={setInput} send={send} listening={listening} setListening={setListening} onMic={startRecording} lang={lang} onConfirm={confirmFact} onReadAloud={()=>readAloud(messages[messages.length-1]?.text)}/><div className="roadmap-card"><div className="card-title"><div><span className="section-kicker">YOUR NEXT BEST STEPS</span><h3>A clear path forward</h3></div><Waypoints size={21}/></div><div className="roadmap">{(actions.roadmap.length ? actions.roadmap.slice(0,3) : [{id:'prepare',title:'Prepare Aadhaar and bank account with IFSC',documents:[]},{id:'csc',title:'Visit your nearest CSC',documents:[]},{id:'income',title:'Ask your college for an income certificate',documents:[]}]).map((step,index)=><Step key={step.id} number={String(index+1)} title={step.title} meta={step.documents?.length ? `Carry ${step.documents.join(', ')}` : 'Next step in your Haq plan'} last={index===2}/>)}</div>{actions.unlock_suggestions?.[0] && <div className="unlock-note"><Sparkles size={15}/><span><strong>Best unlock:</strong> {actions.unlock_suggestions[0].hint} may unlock {actions.unlock_suggestions[0].unlocks_count} scheme{actions.unlock_suggestions[0].unlocks_count===1?'':'s'}.</span></div>}<button className="text-button" onClick={share}>Share this roadmap <ArrowRight size={15}/></button></div></aside>
        </section>
      </div>
    </main>
    {showShare && <div className="modal-backdrop" onClick={()=>setShowShare(false)}><div className="share-modal" onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>setShowShare(false)}><X size={18}/></button><div className="modal-icon"><ClipboardList size={22}/></div><span className="section-kicker">READY TO TAKE WITH YOU</span><h2>Your Haq summary</h2><p>Copy this summary or download it. Nothing is shared until you choose an action.</p><div className="summary-box"><strong>Current Haq session</strong><span>{eligibleCount} eligible result{eligibleCount===1?'':'s'} · {nearMissCount} near-miss</span><span>Next steps and documents are based on the facts confirmed in this session.</span></div>{handoff && <div className="qr-box"><QRCodeCanvas value={handoff.qr_text} size={150} includeMargin/><span>Temporary handoff · expires in 30 minutes</span></div>}<div className="modal-actions"><button className="secondary-cta" onClick={copySummary}>Copy text</button><button className="secondary-cta" onClick={createHandoff}><ShieldCheck size={17}/> Create QR handoff</button><button className="primary-cta" onClick={()=>window.print()}><Download size={17}/> Download</button></div><small><LockKeyhole size={12}/> User-initiated sharing only · QR contains coarse confirmed facts only</small></div></div>}
  </div>
}

function SchemeCard({scheme,expanded,onToggle,onWhatIf}){
  const labels = { age_range:'Age 16–59', entry_age:'Entry age 18–40', monthly_income:'Monthly income limit', unorganised_worker:'Unorganised worker', no_epfo_esic:'No EPFO / ESIC membership', no_nps:'No NPS membership', not_income_tax_payer:'Not an income tax payer', student_status:'Student status', category:'OBC category', annual_family_income:'Annual family income limit' };
  const reasons = (scheme.conditions || []).map(condition => [condition.outcome, labels[condition.condition_id] || condition.condition_id]);
  const statusLabel = scheme.status === 'eligible' ? 'ELIGIBLE' : scheme.status === 'not_eligible' ? 'NOT ELIGIBLE' : scheme.status === 'near_miss' ? 'NEAR-MISS' : 'MORE ANSWERS NEEDED';
  const tone = scheme.status === 'eligible' ? 'success' : scheme.status === 'near_miss' ? 'warning' : 'neutral';
  const unknownCount = scheme.unknown_conditions?.length || 0;
  const sourceLabel = scheme.verified === false ? 'Demo rule · not verified' : `Official source · ${scheme.last_verified || 'date pending'}`;
  const failed = scheme.conditions?.find(condition => condition.outcome === 'fail');
  const whatIfValue = Array.isArray(failed?.required) ? failed.required[0] : failed?.required;
  return <article className={`scheme-card ${expanded?'expanded':''}`}><div className="scheme-main" onClick={onToggle}><div className={`scheme-icon ${scheme.color}`}>{scheme.icon}</div><div className="scheme-info"><div className="scheme-top"><Badge tone={tone}>{statusLabel}</Badge><span className="scheme-kind">{scheme.kind}</span>{scheme.verified === false && <Badge tone="warning">DEMO</Badge>}</div><h3>{scheme.name?.en || scheme.scheme_id}</h3><p>{scheme.copy}{unknownCount > 0 && ` ${unknownCount} answer${unknownCount === 1 ? '' : 's'} still needed.`}</p><div className="reason-inline">{reasons.slice(0,2).map(([t,x])=><span key={x}>{t==='pass'?<Check size={14}/>:<CircleHelp size={14}/>} {x}</span>)}{reasons.length>2&&<span className="more">+{reasons.length-2} checks</span>}{unknownCount > 0 && <span className="more">{unknownCount} unknown</span>}</div></div><div className="scheme-right"><ChevronDown size={18} className={expanded?'rotate':''}/></div></div>{expanded&&<div className="scheme-details"><div className="detail-col"><span className="detail-label">WHY THIS RESULT</span>{reasons.map(([t,x])=><div className={`detail-row ${t}`} key={x}>{t==='pass'?<Check size={15}/>:<CircleHelp size={15}/>}<span>{x}</span></div>)}{scheme.status === 'near_miss' && failed && <button className="whatif-button" onClick={event=>{event.stopPropagation(); onWhatIf(failed.fact, whatIfValue)}}><Sparkles size={14}/> Try this as a what-if</button>}</div><div className="detail-col"><span className="detail-label">CARRY WITH YOU</span>{(scheme.documents || []).map(d=><div className="detail-row doc" key={d}><FileText size={15}/><span>{d}</span></div>)}<div className="where"><span>Where to go</span><strong>{scheme.where}</strong></div></div><div className="source-line"><BookOpen size={14}/> {sourceLabel}<a href={scheme.source_url} target="_blank" rel="noreferrer">Open source ↗</a></div></div>}</article>
}
function Conversation({messages,input,setInput,send,listening,onMic,lang,onConfirm,onReadAloud}){const incomePrompt = lang === 'हिं' ? 'Aapki mahine ki kamai kitni hai? Udaharan: terah hazaar rupaye.' : 'What is your monthly income? You can say, for example, “thirteen thousand rupees”.'; return <div className="conversation-card"><div className="card-title"><div><span className="section-kicker">VOICE ASSISTANT</span><h3>Talk to Haq</h3></div><Badge tone="neutral"><span className="green-dot"/> Listening ready</Badge></div><div className="message-list">{messages.slice(-5).map((m,i)=>{const text = lang === 'हिं' && m.from === 'haq' && m.text.startsWith('What is your monthly income?') ? incomePrompt : m.text; return <div className={`message ${m.from}`} key={i}><div className="message-avatar">{m.from==='haq'?<Bot size={15}/>:<span>R</span>}</div><div><div className="message-bubble">{text}{m.confirm&&<div className="confirm-row"><button onClick={()=>onConfirm(m.fact,true)}><Check size={14}/> Yes, correct</button><button onClick={()=>onConfirm(m.fact,false)}><RotateCcw size={14}/> Change</button></div>}</div><span className="message-time">{m.time}</span></div></div>})}</div><div className="composer"><div className="composer-input"><input value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>e.key==='Enter'&&send()} placeholder={lang === 'हिं' ? 'Jawaab type karein ya mic dabayein…' : 'Type a reply or tap the mic…'}/><IconButton label="Send" onClick={send}><ArrowRight size={17}/></IconButton></div><button className={`mic-button ${listening?'listening':''}`} onClick={onMic}>{listening?<Pause size={22}/>:<Mic size={22}/>}<span>{listening?'Listening…':'Tap to speak'}</span></button></div><div className="conversation-foot"><span><ShieldCheck size={14}/> Facts are confirmed before they’re used</span><button onClick={onReadAloud}><Volume2 size={14}/> Read aloud</button></div></div>}
function Step({number,title,meta,done,last}){return <div className={`step ${last?'last':''}`}><div className={`step-number ${done?'done':''}`}>{done?<Check size={15}/>:number}</div><div><strong>{title}</strong><span>{meta}</span></div></div>}

createRoot(document.getElementById('root')).render(<App/>);
