import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { QRCodeCanvas } from 'qrcode.react';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Bookmark,
  BookOpen,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleHelp,
  ClipboardList,
  Download,
  ExternalLink,
  Flag,
  HelpCircle,
  LockKeyhole,
  MessageCircle,
  Mic,
  Play,
  Printer,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import {
  API_URL,
  CONDITION_LABELS,
  DOCUMENT_META,
  FACT_LABELS,
  QUICK_OPTIONS,
  RELATION_OPTIONS,
  SAMPLE_STUDIO_RULE,
  SCHEME_META,
  SYNTHETIC_DEMO_SCRIPTS,
  UNLOCK_HINTS,
  buildIcsReminder,
} from './data.js';
import { UI } from './i18n.js';
import './styles.css';

function pickBestVoice(langCode) {
  if (!window.speechSynthesis) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;
  const target = langCode === 'hi' ? 'hi-in' : 'en-in';
  const fallbackPrefix = langCode === 'hi' ? 'hi' : 'en';
  return (
    voices.find((v) => v.lang?.toLowerCase() === target) ||
    voices.find((v) => v.lang?.toLowerCase().startsWith(fallbackPrefix)) ||
    null
  );
}

function App() {
  const [view, setView] = useState('talk'); // talk | results | household | proof
  const [lang, setLang] = useState('en'); // en | hi
  const [simpleMode, setSimpleMode] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [speechRate, setSpeechRate] = useState(0.9); // calmer, clearer default pace
  const [fontScale, setFontScale] = useState('normal'); // normal | large | xlarge
  const [highContrast, setHighContrast] = useState(false);
  const [openFaqAcc, setOpenFaqAcc] = useState(0);

  // SonyLIV-style Household Profile Picker & Start-of-Journey Sign-In Gate
  const [showProfilePicker, setShowProfilePicker] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(() => {
    try {
      return !localStorage.getItem('haq_auth_mode');
    } catch {
      return true;
    }
  });
  const [showAddMemberInPicker, setShowAddMemberInPicker] = useState(false);
  const [authBadge, setAuthBadge] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('haq_auth_mode') || 'null') || { mode: 'guest', label: 'Guest · Zero PII' };
    } catch {
      return { mode: 'guest', label: 'Guest · Zero PII' };
    }
  });
  const [cscOperatorId, setCscOperatorId] = useState('');
  const [qrImportInput, setQrImportInput] = useState('');

  const saveAuthMode = useCallback((modeObj) => {
    setAuthBadge(modeObj);
    try {
      localStorage.setItem('haq_auth_mode', JSON.stringify(modeObj));
    } catch {
      // Ignore storage error
    }
  }, []);

  const relationIcon = (rel) => {
    const found = RELATION_OPTIONS.find((r) => r.id === rel);
    return found ? found.icon : '👷';
  };

  const [sessionId, setSessionId] = useState(null);
  const [apiOnline, setApiOnline] = useState('connecting');

  const [members, setMembers] = useState([]);
  const [activeMemberId, setActiveMemberId] = useState('m1');
  const [nextFact, setNextFact] = useState(null);
  const [nextQuestion, setNextQuestion] = useState('');
  const [nextQuestionSimple, setNextQuestionSimple] = useState('');
  const [questionCount, setQuestionCount] = useState(0);
  const [pendingConfirmation, setPendingConfirmation] = useState(null);
  const [householdPrompt, setHouseholdPrompt] = useState(null);

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');

  // Explicit, stable Voice State Machine: idle | listening | processing | speaking
  const [voiceState, setVoiceState] = useState('idle');
  const [interimTranscript, setInterimTranscript] = useState('');

  const [statusFilter, setStatusFilter] = useState('all');
  const [schemeSearch, setSchemeSearch] = useState('');
  const [expandedScheme, setExpandedScheme] = useState('pm-sym');
  const [whatIfPreview, setWhatIfPreview] = useState(null);
  const [faqInput, setFaqInput] = useState('');
  const [faqAnswer, setFaqAnswer] = useState(null);
  const [mockStatusMap, setMockStatusMap] = useState({});

  const [toast, setToast] = useState('');
  const [showShare, setShowShare] = useState(false);
  const [showDigiLockerModal, setShowDigiLockerModal] = useState(false);
  const [summaryData, setSummaryData] = useState(null);
  const [qrData, setQrData] = useState(null);
  const [reportScheme, setReportScheme] = useState(null);
  const [reportNote, setReportNote] = useState('');

  const [personaProof, setPersonaProof] = useState(null);
  const [benchmarkData, setBenchmarkData] = useState(null);
  const [benchmarkLoading, setBenchmarkLoading] = useState(false);
  const [operatorMetrics, setOperatorMetrics] = useState(null);
  const [schemesMeta, setSchemesMeta] = useState([]);
  const [studioJson, setStudioJson] = useState(SAMPLE_STUDIO_RULE);
  const [studioResult, setStudioResult] = useState(null);

  const recognitionRef = useRef(null);
  const audioRef = useRef(null);
  const speakTokenRef = useRef(0);
  const submittingRef = useRef(false);
  const latestTranscriptRef = useRef('');
  const transcriptBoxRef = useRef(null);
  const assistantSectionRef = useRef(null);
  const directoryRef = useRef(null);
  const finalTranscriptRef = useRef('');

  // Anonymous local claim tracker (stored strictly in browser localStorage — zero PII!)
  const [claimStatus, setClaimStatus] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('haq_claim_tracker') || '{}');
    } catch {
      return {};
    }
  });

  // Saved shortlist is deliberately local-only: useful on shared/low-connectivity devices without storing PII.
  const [savedSchemes, setSavedSchemes] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('haq_saved_schemes') || '[]');
    } catch {
      return [];
    }
  });
  const toggleSavedScheme = useCallback((schemeId) => {
    setSavedSchemes((prev) => {
      const next = prev.includes(schemeId) ? prev.filter((id) => id !== schemeId) : [...prev, schemeId];
      try {
        localStorage.setItem('haq_saved_schemes', JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  }, []);

  const updateClaimStatus = useCallback((schemeId, value) => {
    setClaimStatus((prev) => {
      const next = { ...prev, [schemeId]: value };
      try {
        localStorage.setItem('haq_claim_tracker', JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  }, []);

  const t = UI[lang];

  const activeMember = useMemo(
    () => members.find((m) => m.member_id === activeMemberId) || members[0] || null,
    [members, activeMemberId]
  );

  const activeResults = whatIfPreview?.results || activeMember?.results || [];
  const activeActions = activeMember?.actions || { roadmap: [], unlock_suggestions: [] };
  const confirmedFacts = activeMember?.confirmed_facts || {};

  const counts = useMemo(() => {
    const c = { all: activeResults.length, eligible: 0, near_miss: 0, not_eligible: 0, insufficient_information: 0, saved: 0 };
    for (const r of activeResults) c[r.status] = (c[r.status] || 0) + 1;
    c.saved = activeResults.filter((r) => savedSchemes.includes(r.scheme_id)).length;
    return c;
  }, [activeResults, savedSchemes]);

  const filteredResults = useMemo(() => {
    const statusResults = statusFilter === 'saved'
      ? activeResults.filter((r) => savedSchemes.includes(r.scheme_id))
      : statusFilter === 'all'
        ? activeResults
        : activeResults.filter((r) => r.status === statusFilter);
    const query = schemeSearch.trim().toLowerCase();
    if (!query) return statusResults;
    return statusResults.filter((r) => {
      const meta = SCHEME_META[r.scheme_id];
      const haystack = [r.scheme_id, r.name?.en, r.name?.hi, meta?.summary?.en, meta?.summary?.hi, meta?.benefitTag?.en, meta?.benefitTag?.hi]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [activeResults, statusFilter, savedSchemes, schemeSearch]);

  useEffect(() => {
    if (window.speechSynthesis) {
      window.speechSynthesis.getVoices();
      window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
    }
    return () => {
      recognitionRef.current?.abort?.();
      window.speechSynthesis?.cancel?.();
    };
  }, []);

  // Scroll ONLY inside the fixed-height transcript container — NEVER jump the whole webpage!
  useEffect(() => {
    const box = transcriptBoxRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [messages.length]);

  const stopAllSpeech = useCallback(() => {
    speakTokenRef.current += 1; // Cancel any in-flight /tts fetch so stale audio never starts playing
    recognitionRef.current?.stop?.();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    window.speechSynthesis?.cancel?.();
    setInterimTranscript('');
    setVoiceState((prev) => (prev === 'processing' ? prev : 'idle'));
  }, []);

  const browserSpeakFallback = useCallback(
    (text, rateVal, token) => {
      if (token !== speakTokenRef.current) return;
      if (!window.speechSynthesis) {
        setVoiceState('idle');
        return;
      }
      try {
        window.speechSynthesis.cancel();
        window.speechSynthesis.resume(); // Fix Chrome silent-pause bug mid-session
        const utterance = new SpeechSynthesisUtterance(text);
        const preferred = pickBestVoice(lang);
        if (preferred) utterance.voice = preferred;
        utterance.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
        utterance.rate = rateVal;
        utterance.onstart = () => {
          if (token === speakTokenRef.current) setVoiceState('speaking');
        };
        utterance.onend = () => {
          if (token === speakTokenRef.current) setVoiceState((prev) => (prev === 'speaking' ? 'idle' : prev));
        };
        utterance.onerror = () => {
          if (token === speakTokenRef.current) setVoiceState((prev) => (prev === 'speaking' ? 'idle' : prev));
        };
        window.speechSynthesis.speak(utterance);
      } catch {
        setVoiceState('idle');
      }
    },
    [lang]
  );

  // Neural Indian TTS (edge-tts via /tts) with 2.5s timeout + token-guarded cancel + browser fallback
  const speak = useCallback(
    async (text, rateOverride, force = false) => {
      if (!text) return;
      if (!force && !autoSpeak) return;
      const token = ++speakTokenRef.current;
      const rateVal = rateOverride ?? speechRate;
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      window.speechSynthesis?.cancel?.();
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 2800);
      try {
        const res = await fetch(`${API_URL}/tts`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: text.slice(0, 500), language: lang, rate: rateVal }),
          signal: controller.signal,
        });
        window.clearTimeout(timer);
        if (token !== speakTokenRef.current) return;
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('audio')) {
          const blob = await res.blob();
          if (token !== speakTokenRef.current) return;
          const url = URL.createObjectURL(blob);
          const audio = new Audio(url);
          audioRef.current = audio;
          audio.onplay = () => {
            if (token === speakTokenRef.current) setVoiceState('speaking');
          };
          audio.onended = () => {
            URL.revokeObjectURL(url);
            if (audioRef.current === audio) audioRef.current = null;
            if (token === speakTokenRef.current) setVoiceState((prev) => (prev === 'speaking' ? 'idle' : prev));
          };
          audio.onerror = () => {
            URL.revokeObjectURL(url);
            if (audioRef.current === audio) audioRef.current = null;
            browserSpeakFallback(text, rateVal, token);
          };
          await audio.play();
          return;
        }
      } catch {
        window.clearTimeout(timer);
        // Timeout, offline, or autoplay rejection — fall back cleanly without disabling autoSpeak
      }
      browserSpeakFallback(text, rateVal, token);
    },
    [lang, speechRate, autoSpeak, browserSpeakFallback]
  );

  const applyPayload = useCallback((payload) => {
    if (payload.results) setMembers(payload.results);
    if (payload.active_member_id || payload.member_id) {
      setActiveMemberId(payload.active_member_id || payload.member_id);
    }
    if ('next_fact' in payload) setNextFact(payload.next_fact);
    if (payload.next_question) setNextQuestion(payload.next_question);
    if (payload.next_question_simple) setNextQuestionSimple(payload.next_question_simple);
    if (typeof payload.question_count === 'number') setQuestionCount(payload.question_count);
  }, []);

  const ensureFreshSession = useCallback(
    async (language = lang) => {
      const res = await fetch(`${API_URL}/session?language=${language}`, { method: 'POST' });
      if (!res.ok) throw new Error('session error');
      const payload = await res.json();
      setSessionId(payload.session_id);
      setApiOnline('online');
      setWhatIfPreview(null);
      setPendingConfirmation(null);
      setHouseholdPrompt(null);
      applyPayload(payload);
      return payload.session_id;
    },
    [applyPayload, lang]
  );

  const sessionRequest = useCallback(
    async (subPath, options = {}) => {
      let sid = sessionId || (await ensureFreshSession(lang));
      let res = await fetch(`${API_URL}/session/${sid}${subPath}`, options);
      if (res.status === 404) {
        sid = await ensureFreshSession(lang);
        setToast(
          lang === 'hi'
            ? 'सर्वर रीस्टार्ट हुआ था — नया सत्र अपने आप शुरू हो गया।'
            : 'Backend restarted — started a fresh session automatically.'
        );
        res = await fetch(`${API_URL}/session/${sid}${subPath}`, options);
      }
      return res;
    },
    [sessionId, ensureFreshSession, lang]
  );

  const initSession = useCallback(
    async (language = lang) => {
      setApiOnline('connecting');
      try {
        await ensureFreshSession(language);
        setMessages([{ from: 'haq', text: UI[language].greeting, isGreeting: true }]);
        setFaqAnswer(null);
        setMockStatusMap({});
      } catch {
        setApiOnline('offline');
      }
    },
    [ensureFreshSession, lang]
  );

  useEffect(() => {
    initSession('en');
    fetch(`${API_URL}/schemes`).then((r) => r.json()).then(setSchemesMeta).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const loadProofData = useCallback(() => {
    fetch(`${API_URL}/proof/personas`).then((r) => r.json()).then(setPersonaProof).catch(() => {});
    fetch(`${API_URL}/operator/metrics`).then((r) => r.json()).then(setOperatorMetrics).catch(() => {});
    fetch(`${API_URL}/schemes`).then((r) => r.json()).then(setSchemesMeta).catch(() => {});
  }, []);

  useEffect(() => {
    if (view === 'proof') loadProofData();
  }, [view, loadProofData]);

  const changeView = useCallback(
    (nextView) => {
      stopAllSpeech();
      setView(nextView);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [stopAllSpeech]
  );

  const switchLanguage = async (nextLang) => {
    stopAllSpeech();
    setLang(nextLang);
    setMessages((prev) => prev.map((m) => (m.isGreeting ? { ...m, text: UI[nextLang].greeting } : m)));
    setFaqAnswer(null);
    if (pendingConfirmation) {
      const fLabel = FACT_LABELS[pendingConfirmation.fact]?.[nextLang] || pendingConfirmation.fact;
      const val =
        typeof pendingConfirmation.value === 'number' && pendingConfirmation.fact.includes('income')
          ? `₹${pendingConfirmation.value.toLocaleString()}`
          : String(pendingConfirmation.value);
      setPendingConfirmation({
        ...pendingConfirmation,
        spoken_text:
          nextLang === 'hi'
            ? `आपने ${fLabel} ${val} बताया। क्या यह सही है?`
            : `You said ${fLabel} is ${val}. Is that correct?`,
      });
    }
    if (sessionId) {
      try {
        const res = await fetch(`${API_URL}/session/${sessionId}?language=${nextLang}`);
        if (res.status === 404) await ensureFreshSession(nextLang);
        else if (res.ok) applyPayload(await res.json());
      } catch {
        // Ignore
      }
    }
    if (showShare && sessionId) {
      fetch(`${API_URL}/session/${sessionId}/summary?language=${nextLang}`)
        .then((r) => r.json())
        .then(setSummaryData)
        .catch(() => {});
    }
    setToast(nextLang === 'hi' ? 'भाषा हिंदी कर दी गई है।' : 'Language switched to English.');
  };

  const handleSubmitText = async (raw) => {
    const text = (raw ?? input).trim();
    if (!text) return;
    setInput('');
    setInterimTranscript('');

    // Eyes-free voice commands (Hindi + Hinglish + English)
    const lower = text.toLowerCase();
    const promptToSpeak = pendingConfirmation
      ? pendingConfirmation.spoken_text
      : simpleMode && nextQuestionSimple
        ? nextQuestionSimple
        : nextQuestion;
    if (/^(repeat|again|dobara|phir se|say again)$/.test(lower) || text.includes('फिर से बोलो') || text.includes('दोबारा बोलो')) {
      if (promptToSpeak) speak(promptToSpeak, speechRate, true);
      setToast(lang === 'hi' ? 'सवाल फिर से पढ़ा जा रहा है।' : 'Repeating current prompt.');
      return;
    }
    if (/^(slower|slow|dheere|dheere bolo)$/.test(lower) || text.includes('धीरे बोलो') || text.includes('धीरे')) {
      setSpeechRate(0.75);
      if (promptToSpeak) speak(promptToSpeak, 0.75, true);
      setToast(lang === 'hi' ? 'धीमी आवाज़ में पढ़ा जा रहा है।' : 'Repeating slower (0.75×).');
      return;
    }
    if (/^(simpler|simple|aasaan|asan)$/.test(lower) || text.includes('सरल भाषा') || text.includes('आसान')) {
      setSimpleMode(true);
      const simp = nextQuestionSimple || promptToSpeak;
      if (simp) speak(simp, speechRate, true);
      return;
    }
    if (/^(summary|my benefits|results|show results)$/.test(lower) || text.includes('सारांश') || text.includes('मेरे लाभ')) {
      changeView('results');
      speakBenefitsSummary();
      return;
    }
    if (lower === 'hindi' || text === 'हिंदी' || text === 'हिन्दी') {
      await switchLanguage('hi');
      return;
    }
    if (lower === 'english' || text === 'अंग्रेज़ी' || text === 'अंग्रेजी') {
      await switchLanguage('en');
      return;
    }

    if (submittingRef.current) return; // Prevent double-submit race on rapid Enter/clicks
    submittingRef.current = true;
    setWhatIfPreview(null);
    setVoiceState('processing');
    setMessages((prev) => [...prev, { from: 'user', text }]);
    try {
      const res = await sessionRequest('/text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, language: lang, member_id: activeMemberId }),
      });
      const payload = await res.json();
      applyPayload(payload);
      setVoiceState('idle');

      if (payload.type === 'confirmation_required') {
        setPendingConfirmation({ fact: payload.fact, value: payload.value, spoken_text: payload.spoken_text });
        setHouseholdPrompt(null);
        setMessages((prev) => [...prev, { from: 'haq', text: payload.spoken_text }]);
        speak(payload.spoken_text);
      } else if (payload.type === 'household_suggestion') {
        setHouseholdPrompt({
          relation: payload.suggested_relation,
          spoken_text: payload.spoken_text,
          suggested_facts: payload.suggested_facts || {},
        });
        setPendingConfirmation(null);
        setMessages((prev) => [...prev, { from: 'haq', text: payload.spoken_text }]);
        speak(payload.spoken_text);
      } else if (payload.type === 'member_added') {
        setHouseholdPrompt(null);
        const relName = UI[lang].relation[payload.added_relation] || payload.added_relation;
        setToast(lang === 'hi' ? `${relName} का नया प्रोफ़ाइल बन गया।` : `Switched to new profile: ${relName}.`);
        const pendingKeys = Object.keys(payload.pending_facts || {});
        if (pendingKeys.length > 0) {
          const pf = pendingKeys[0];
          const pv = payload.pending_facts[pf];
          const fLabel = FACT_LABELS[pf]?.[lang] || pf;
          const vLabel = typeof pv === 'number' && pf.includes('income') ? `₹${pv.toLocaleString()}` : String(pv);
          const confirmMsg =
            lang === 'hi'
              ? `आपने ${relName} के लिए ${fLabel} ${vLabel} बताया। क्या यह सही है?`
              : `You said your ${payload.added_relation}'s ${fLabel.toLowerCase()} is ${vLabel}. Is that correct?`;
          setPendingConfirmation({ fact: pf, value: pv, spoken_text: confirmMsg });
          setMessages((prev) => [...prev, { from: 'haq', text: confirmMsg }]);
          speak(confirmMsg);
        } else {
          setPendingConfirmation(null);
          setMessages((prev) => [...prev, { from: 'haq', text: payload.spoken_text }]);
          speak(payload.spoken_text);
        }
      } else if (payload.type === 'why_explanation') {
        setMessages((prev) => [...prev, { from: 'haq', text: payload.spoken_text }]);
        speak(payload.spoken_text);
      } else if (payload.type === 'faq_answer') {
        setMessages((prev) => [...prev, { from: 'haq', text: payload.spoken_text, faq: payload.faq }]);
        speak(payload.spoken_text);
      } else {
        setPendingConfirmation(null);
        const reply = payload.spoken_text || (simpleMode ? payload.next_question_simple : payload.next_question);
        if (reply) {
          setMessages((prev) => [...prev, { from: 'haq', text: reply }]);
          speak(reply);
        }
      }
    } catch {
      setVoiceState('idle');
      setToast(lang === 'hi' ? 'लोकल API से संपर्क नहीं हो पाया। पोर्ट 8000 जाँचें।' : 'Could not reach local API on port 8000.');
    } finally {
      submittingRef.current = false;
    }
  };

  const handleConfirm = async (confirmed) => {
    if (!pendingConfirmation) return;
    stopAllSpeech();
    try {
      const res = await sessionRequest('/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fact: pendingConfirmation.fact, confirmed, language: lang, member_id: activeMemberId }),
      });
      const payload = await res.json();
      applyPayload(payload);
      if (payload.type === 'confirmation_required') {
        setPendingConfirmation({ fact: payload.fact, value: payload.value, spoken_text: payload.spoken_text });
        setMessages((prev) => [...prev, { from: 'haq', text: payload.spoken_text }]);
        speak(payload.spoken_text);
      } else {
        setPendingConfirmation(null);
        const ack = confirmed
          ? lang === 'hi' ? 'धन्यवाद, मैंने इसे पक्का कर लिया।' : 'Confirmed and saved for this session.'
          : lang === 'hi' ? 'ठीक है, इसे दोबारा पूछते हैं।' : 'Got it — let us re-check that.';
        const nextText = payload.next_question ? `${ack} ${payload.next_question}` : ack;
        setMessages((prev) => [...prev, { from: 'haq', text: nextText }]);
        speak(nextText);
      }
    } catch {
      setToast(lang === 'hi' ? 'पुष्टि नहीं हो सकी। कृपया फिर प्रयास करें।' : 'Confirmation failed. Please retry.');
    }
  };

  const handleQuickFact = async (fact, value) => {
    stopAllSpeech();
    setWhatIfPreview(null);
    try {
      const res = await sessionRequest('/fact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fact, value, language: lang, member_id: activeMemberId }),
      });
      const payload = await res.json();
      applyPayload(payload);
      setPendingConfirmation(null);
      const label = FACT_LABELS[fact]?.[lang] || fact;
      const displayVal = typeof value === 'boolean' ? (value ? t.yesText : t.noText) : String(value);
      const nextText = simpleMode ? payload.next_question_simple : payload.next_question;
      setMessages((prev) => [
        ...prev,
        { from: 'user', text: `${label}: ${displayVal}` },
        ...(nextText ? [{ from: 'haq', text: nextText }] : []),
      ]);
      if (nextText) speak(nextText);
      if (payload.complete) {
        setToast(lang === 'hi' ? 'सभी ज़रूरी सवाल पूरे हुए! "मेरे लाभ" देखें।' : 'All checks complete! Open Benefits to view your results.');
      }
    } catch {
      setToast(lang === 'hi' ? 'जानकारी अपडेट नहीं हो सकी।' : 'Could not update fact.');
    }
  };

  const handleAddMember = async (relation, prefill = {}) => {
    stopAllSpeech();
    try {
      const res = await sessionRequest('/member', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ relation, language: lang, prefill }),
      });
      const payload = await res.json();
      setHouseholdPrompt(null);
      setPendingConfirmation(null);
      setWhatIfPreview(null);
      applyPayload(payload);
      const relLabel = t.relation[relation] || relation;
      const msg =
        lang === 'hi'
          ? `${relLabel} का नया प्रोफ़ाइल बना। ${payload.next_question || ''}`
          : `Added profile for ${relLabel}. ${payload.next_question || ''}`;
      setMessages((prev) => [...prev, { from: 'haq', text: msg }]);
      setToast(lang === 'hi' ? `${relLabel} को परिवार में जोड़ा गया।` : `Switched to new member: ${relLabel}`);
      changeView('talk');
      speak(msg);
    } catch {
      setToast(lang === 'hi' ? 'सदस्य नहीं जुड़ सका।' : 'Could not add household member.');
    }
  };

  const handleSelectMember = async (memberId) => {
    stopAllSpeech();
    try {
      const res = await sessionRequest('/member/select', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ member_id: memberId, language: lang }),
      });
      const payload = await res.json();
      setWhatIfPreview(null);
      setPendingConfirmation(null);
      applyPayload(payload);
    } catch {
      setToast(lang === 'hi' ? 'सदस्य बदल नहीं सके।' : 'Could not switch member.');
    }
  };

  const handleToggleDocument = async (documentId, currentStatus) => {
    const have = currentStatus !== 'have';
    try {
      const res = await sessionRequest('/document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ document_id: documentId, have, member_id: activeMemberId }),
      });
      const payload = await res.json();
      if (payload.results) setMembers(payload.results);
    } catch {
      setToast(lang === 'hi' ? 'दस्तावेज़ अपडेट नहीं हो सका।' : 'Could not update document status.');
    }
  };

  const handleWhatIf = async (fact, value) => {
    try {
      const res = await sessionRequest('/what-if', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fact, value, member_id: activeMemberId }),
      });
      const payload = await res.json();
      setWhatIfPreview({ fact, value, results: payload.results });
      setToast(lang === 'hi' ? 'What-If प्रीव्यू चालू — असली प्रोफ़ाइल सुरक्षित है।' : 'What-If preview active — confirmed profile is unchanged.');
    } catch {
      setToast(lang === 'hi' ? 'What-If प्रीव्यू नहीं चल सका।' : 'Could not run What-If preview.');
    }
  };

  const handleMockStatus = async (schemeId) => {
    try {
      const res = await fetch(`${API_URL}/mock-status/${schemeId}?language=${lang}`);
      const data = await res.json();
      setMockStatusMap((prev) => ({ ...prev, [schemeId]: data }));
    } catch {
      // Ignore
    }
  };

  const handleAskFaq = async (questionOverride) => {
    const q = (questionOverride ?? faqInput).trim();
    if (!q) return;
    setFaqInput(q);
    try {
      const res = await fetch(`${API_URL}/faq`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q, language: lang }),
      });
      const data = await res.json();
      setFaqAnswer(data);
      speak(data.answer, undefined, true);
    } catch {
      setToast(lang === 'hi' ? 'FAQ जाँच विफल हुई।' : 'FAQ check failed.');
    }
  };

  const speakBenefitsSummary = useCallback(() => {
    const elig = activeResults.filter((r) => r.status === 'eligible');
    const near = activeResults.filter((r) => r.status === 'near_miss');
    const firstStep = activeActions.roadmap?.[0];
    if (lang === 'hi') {
      const names = elig.map((r) => r.name?.hi || r.name?.en).join(', ');
      const stepTxt = firstStep ? ` पहला कदम: ${firstStep.title_hi || firstStep.title}।` : '';
      const msg = elig.length
        ? `आप ${elig.length} योजनाओं के पात्र हैं: ${names}। ${near.length ? `${near.length} नज़दीकी चूक हैं।` : ''}${stepTxt}`
        : `अभी कोई पूर्ण पात्र योजना नहीं मिली। कृपया कुछ और सवालों के जवाब दें।`;
      speak(msg, 0.88, true);
    } else {
      const names = elig.map((r) => r.name?.en || r.scheme_id).join(', ');
      const stepTxt = firstStep ? ` First step: ${firstStep.title}.` : '';
      const msg = elig.length
        ? `You qualify for ${elig.length} scheme${elig.length === 1 ? '' : 's'}: ${names}. ${near.length ? `There is ${near.length} near-miss to check.` : ''}${stepTxt}`
        : `No full eligible match yet. Answer a few more questions to check all 5 schemes.`;
      speak(msg, 0.92, true);
    }
  }, [activeResults, activeActions, lang, speak]);

  // Calm, stable push-to-talk with live interim transcript (never cuts off mid-word or jumps layout!)
  const handleVoiceButton = async () => {
    if (voiceState === 'speaking') {
      stopAllSpeech();
      return;
    }
    if (voiceState === 'listening') {
      recognitionRef.current?.stop?.();
      return;
    }

    window.speechSynthesis?.cancel?.();
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        rec.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
        rec.interimResults = true;
        rec.continuous = false;
        rec.maxAlternatives = 1;
        finalTranscriptRef.current = '';
        latestTranscriptRef.current = '';
        recognitionRef.current = rec;
        setInterimTranscript('');
        setVoiceState('listening');

        rec.onresult = (event) => {
          let interim = '';
          let finalText = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const chunk = event.results[i][0].transcript;
            if (event.results[i].isFinal) finalText += chunk + ' ';
            else interim += chunk;
          }
          if (finalText) finalTranscriptRef.current += finalText;
          const combined = (finalTranscriptRef.current + interim).trim();
          latestTranscriptRef.current = combined;
          setInterimTranscript(combined);
        };

        rec.onerror = () => {
          finalTranscriptRef.current = '';
          latestTranscriptRef.current = '';
          setVoiceState('idle');
          setInterimTranscript('');
          setToast(lang === 'hi' ? 'माइक साफ़ नहीं सुनाई दिया। कृपया दोबारा बोलें या नीचे बटन चुनें।' : 'Could not hear clearly. Try again or tap an option below.');
        };

        rec.onend = () => {
          const captured = (finalTranscriptRef.current.trim() || latestTranscriptRef.current.trim());
          finalTranscriptRef.current = '';
          latestTranscriptRef.current = '';
          if (captured) {
            handleSubmitText(captured);
          } else {
            setInterimTranscript('');
            setVoiceState('idle');
          }
        };

        rec.start();
        return;
      } catch {
        setVoiceState('idle');
      }
    }

    setToast(lang === 'hi' ? 'इस ब्राउज़र में लाइव वॉइस उपलब्ध नहीं है — Chrome या Edge खोलें, या नीचे बटन/टाइप का उपयोग करें।' : 'Live browser speech is unavailable here — use Chrome/Edge or tap the buttons below.');
  };

  const openShareModal = async () => {
    stopAllSpeech();
    setShowShare(true);
    try {
      const [sumRes, qrRes] = await Promise.all([
        sessionRequest(`/summary?language=${lang}`),
        sessionRequest('/qr'),
      ]);
      setSummaryData(await sumRes.json());
      setQrData(await qrRes.json());
    } catch {
      setToast(lang === 'hi' ? 'सारांश तैयार नहीं हो सका।' : 'Could not generate summary.');
    }
  };

  const downloadIcs = () => {
    const ics = buildIcsReminder(
      lang === 'hi' ? 'हक़: योजनाओं के लिए CSC जाएँ' : 'Haq: Visit CSC for Benefits Registration',
      summaryData?.text || 'Carry Aadhaar, bank passbook and active mobile number.'
    );
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'haq-csc-reminder.ics';
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadRuleJson = () => {
    const blob = new Blob([studioJson], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'haq-draft-rule.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const submitReport = async () => {
    if (!reportScheme || !reportNote.trim()) return;
    await fetch(`${API_URL}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rule_id: reportScheme, session_id: sessionId, note: reportNote.trim() }),
    });
    setReportScheme(null);
    setReportNote('');
    setToast(lang === 'hi' ? 'धन्यवाद — नियम समीक्षा के लिए दर्ज कर लिया गया।' : 'Thank you — flagged for human rule review.');
  };

  const runBenchmark = async () => {
    setBenchmarkLoading(true);
    try {
      const res = await fetch(`${API_URL}/proof/benchmark`);
      setBenchmarkData(await res.json());
    } catch {
      setToast(lang === 'hi' ? 'बेंचमार्क नहीं चल सका।' : 'Could not run benchmark.');
    } finally {
      setBenchmarkLoading(false);
    }
  };

  const validateStudio = async () => {
    try {
      const parsed = JSON.parse(studioJson);
      const res = await fetch(`${API_URL}/studio/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rule: parsed }),
      });
      setStudioResult(await res.json());
    } catch (e) {
      setStudioResult({ valid: false, errors: [`Invalid JSON: ${e.message}`] });
    }
  };

  const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
  const googleBtnRef = useRef(null);

  const decodeJwtPayload = (token) => {
    try {
      const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      return JSON.parse(decodeURIComponent(atob(part).split('').map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join('')));
    } catch {
      return null;
    }
  };

  useEffect(() => {
    if (!showAuthModal || !GOOGLE_CLIENT_ID || !window.google?.accounts?.id || !googleBtnRef.current) return;
    window.google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: (response) => {
        const claims = decodeJwtPayload(response.credential || '');
        if (claims?.name) {
        saveAuthMode({
          mode: 'google',
          label: claims.given_name || claims.name,
          name: claims.name,
          picture: claims.picture || null,
        });
        setShowAuthModal(false);
        setShowProfilePicker(true);
        setToast(lang === 'hi' ? `Google से स्वागत है, ${claims.given_name || claims.name}!` : `Signed in with Google as ${claims.name}.`);
      }
      },
    });
    googleBtnRef.current.innerHTML = '';
    window.google.accounts.id.renderButton(googleBtnRef.current, {
      theme: 'outline',
      size: 'large',
      width: 260,
      text: 'continue_with',
    });
  }, [showAuthModal, GOOGLE_CLIENT_ID, saveAuthMode, lang]);

  const handleImportQr = async () => {
    const raw = qrImportInput.trim();
    if (!raw) return;
    try {
      const res = await sessionRequest('/import-qr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ qr_text: raw, language: lang }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setToast(err.detail || (lang === 'hi' ? 'अमान्य QR कोड।' : 'Invalid Haq QR payload.'));
        return;
      }
      const payload = await res.json();
      applyPayload(payload);
      setQrImportInput('');
      setShowAuthModal(false);
      setShowProfilePicker(true);
      setToast(
        lang === 'hi'
          ? `QR से ${payload.imported_members} प्रोफ़ाइल वापस लोड हो गए!`
          : `Restored ${payload.imported_members} household profile(s) from QR!`
      );
    } catch {
      setToast(lang === 'hi' ? 'QR आयात विफल हुआ।' : 'Could not import QR profile.');
    }
  };

  const resetAll = async () => {
    stopAllSpeech();
    if (sessionId) await fetch(`${API_URL}/session/${sessionId}/reset`, { method: 'POST' }).catch(() => {});
    await initSession(lang);
    setToast(lang === 'hi' ? 'सत्र साफ़ कर दिया गया। कोई डेटा नहीं बचा।' : 'Session wiped from memory. Starting fresh.');
  };

  const currentDisplayPrompt = pendingConfirmation
    ? pendingConfirmation.spoken_text
    : simpleMode && nextQuestionSimple
      ? nextQuestionSimple
      : nextQuestion || (lang === 'hi' ? 'आपकी पूरी उम्र कितनी है? कृपया साल में बताएं।' : 'How old are you? Please tell me your completed age in years.');

  const relDisplay = (r) => t.relation[r] || r;
  const statusLabel = (s) => t.status[s] || s;

  const voiceStatusHeadline =
    voiceState === 'listening'
      ? lang === 'hi' ? 'सुन रहे हैं… बोलने के बाद रुकें या स्टॉप दबाएं' : 'Listening… pause when done or tap Stop'
      : voiceState === 'processing'
        ? lang === 'hi' ? 'आपकी बात समझ रहे हैं…' : 'Checking your answer against rules…'
        : voiceState === 'speaking'
          ? lang === 'hi' ? 'हक़ बोल रहा है… रोकने के लिए बटन दबाएं' : 'Haq is speaking… tap Stop anytime'
          : lang === 'hi' ? 'बोलने के लिए माइक दबाएं' : 'Tap the mic to speak';

  return (
    <div className={`site-shell ${fontScale === 'large' ? 'a11y-large' : fontScale === 'xlarge' ? 'a11y-xlarge' : ''} ${highContrast ? 'a11y-contrast' : ''}`}>
      {/* ───── Clean Public Website Navbar ───── */}
      <header className="site-header no-print">
        <div className="nav-inner">
          <button className="brand-link" onClick={() => changeView('talk')}>
            <div className="brand-mark">हक़</div>
            <div>
              <div className="brand-name">{lang === 'hi' ? 'हक़' : 'Haq'}</div>
              <div className="brand-tag">{t.brandSub}</div>
            </div>
          </button>

          <nav className="nav-links" aria-label="Main navigation">
            <button className={`nav-link ${view === 'talk' ? 'active' : ''}`} onClick={() => changeView('talk')}>
              <Mic size={16} /> {t.navTalk}
            </button>
            <button className={`nav-link ${view === 'results' ? 'active' : ''}`} onClick={() => changeView('results')}>
              <ClipboardList size={16} /> {t.navResults}
              {counts.eligible > 0 && <span className="nav-pill-count">{counts.eligible}</span>}
            </button>
            <button className={`nav-link ${view === 'household' ? 'active' : ''}`} onClick={() => changeView('household')}>
              <Users size={16} /> {t.navHousehold}
              <span className="nav-pill-count amber">{members.length || 1}</span>
            </button>
            <button className={`nav-link ${view === 'proof' ? 'active' : ''}`} onClick={() => changeView('proof')}>
              <ShieldCheck size={16} /> {t.navProof}
            </button>
          </nav>

          <div className="nav-controls">
            <button
              className="profile-nav-btn"
              onClick={() => setShowProfilePicker(true)}
              title={lang === 'hi' ? 'प्रोफ़ाइल बदलें' : 'Switch Profile'}
            >
              <span className="profile-mini-avatar">{relationIcon(activeMember?.relation || 'self')}</span>
              <span className="hide-mobile">{relDisplay(activeMember?.relation || 'self')}</span>
              <ChevronDown size={13} />
            </button>
            <div className="a11y-group hide-mobile" aria-label="Text size">
              <button className={fontScale === 'normal' ? 'active' : ''} onClick={() => setFontScale('normal')} title="Normal text">A</button>
              <button className={fontScale === 'large' ? 'active' : ''} onClick={() => setFontScale('large')} title="Larger text">A+</button>
              <button className={fontScale === 'xlarge' ? 'active' : ''} onClick={() => setFontScale('xlarge')} title="Extra large text">A++</button>
            </div>
            <button
              className="icon-chip hide-mobile"
              onClick={() => setHighContrast((v) => !v)}
              title={highContrast ? 'Standard contrast' : 'High contrast'}
            >
              {highContrast ? '◐' : '◑'}
            </button>
            <button
              className="icon-chip hide-mobile"
              onClick={() => {
                if (autoSpeak) stopAllSpeech();
                setAutoSpeak((v) => !v);
              }}
              title={autoSpeak ? t.autoVoiceOn : t.autoVoiceOff}
            >
              {autoSpeak ? <Volume2 size={15} /> : <VolumeX size={15} />}
            </button>
            <div className="lang-toggle" role="group" aria-label="Language switch">
              <button className={lang === 'en' ? 'active' : ''} onClick={() => switchLanguage('en')}>EN</button>
              <button className={lang === 'hi' ? 'active' : ''} onClick={() => switchLanguage('hi')}>हिं</button>
            </div>
            <button className="icon-chip" onClick={openShareModal}>
              <Download size={15} />
              <span className="hide-mobile">{t.shareBtn}</span>
            </button>
            <button className="icon-chip hide-mobile" onClick={resetAll} title={t.resetBtn}>
              <RotateCcw size={15} />
            </button>
          </div>
        </div>
      </header>

      <main className="site-main" id="main-content" tabIndex="-1">
        {toast && (
          <div className="toast-bar no-print">
            <div className="toast">
              <Sparkles size={15} />
              <span>{toast}</span>
              <button onClick={() => setToast('')} aria-label="Dismiss"><X size={15} /></button>
            </div>
          </div>
        )}

        {/* ══════════ HOME / VOICE ASSISTANT WEBSITE ══════════ */}
        {view === 'talk' && (
          <>
            <section className="hero-band">
              <div className="hero-inner">
                <div>
                  <h1>
                    {lang === 'hi' ? (
                      <>सरकारी योजनाओं का <span>सही हक़</span>, अब आपकी आवाज़ में।</>
                    ) : (
                      <>Find the government benefits you <span>truly qualify for.</span></>
                    )}
                  </h1>
                  <p className="hero-desc">
                    {lang === 'hi'
                      ? 'हिंदी या अंग्रेज़ी में बोलकर कुछ आसान सवालों के जवाब दें। पात्रता की जाँच केवल सत्यापित नियमों से होती है — न आधार नंबर चाहिए, न पढ़ने की ज़रूरत।'
                      : 'Speak naturally in Hindi, Hinglish, or English. Deterministic rules verify your eligibility — never guesswork — with official sources and document checklists.'}
                  </p>
                  <div className="hero-ctas">
                    <button
                      className="primary-btn"
                      onClick={() => assistantSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                    >
                      <Mic size={17} /> {lang === 'hi' ? 'आवाज़ से जाँच शुरू करें' : 'Start Eligibility Check'} <ArrowRight size={16} />
                    </button>
                    <button
                      className="secondary-btn"
                      onClick={() => directoryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                    >
                      <BookOpen size={16} /> {lang === 'hi' ? '5 योजनाएं देखें' : 'Browse 5 Schemes'}
                    </button>
                  </div>
                  <div className="hero-persona-row">
                    <span className="hero-persona-label">{lang === 'hi' ? 'त्वरित शुरुआत:' : 'Quick start:'}</span>
                    <button
                      className="hero-persona-btn"
                      onClick={() => {
                        assistantSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        handleSubmitText(SYNTHETIC_DEMO_SCRIPTS[0].text[lang]);
                      }}
                    >
                      {lang === 'hi' ? '👷 कामगार' : '👷 Worker'}
                    </button>
                    <button
                      className="hero-persona-btn"
                      onClick={() => handleAddMember('sister', { is_student: true })}
                    >
                      {lang === 'hi' ? '🎓 कॉलेज बहन' : '🎓 Student Sister'}
                    </button>
                    <button
                      className="hero-persona-btn"
                      onClick={() => handleAddMember('father', {})}
                    >
                      {lang === 'hi' ? '👴 पिता (पेंशन/बीमा)' : '👴 Parent (Insurance)'}
                    </button>
                  </div>
                </div>

                <div className="hero-trust-row">
                  <div className="trust-item">
                    <div className="trust-icon"><ShieldCheck size={19} /></div>
                    <div>
                      <strong>{lang === 'hi' ? 'नियम तय करते हैं, AI नहीं' : 'Rules decide, AI only listens'}</strong>
                      <span>{lang === 'hi' ? '30/30 पर्सोना जाँच में सटीक' : '30/30 verified on test personas'}</span>
                    </div>
                  </div>
                  <div className="trust-item">
                    <div className="trust-icon"><LockKeyhole size={19} /></div>
                    <div>
                      <strong>{lang === 'hi' ? '100% गोपनीय व ऑफ़लाइन' : 'Zero Aadhaar or phone stored'}</strong>
                      <span>{lang === 'hi' ? 'सत्र केवल डिवाइस की मेमोरी में' : 'Runs in-memory on this device'}</span>
                    </div>
                  </div>
                  <div className="trust-item">
                    <div className="trust-icon"><Users size={19} /></div>
                    <div>
                      <strong>{lang === 'hi' ? 'पूरे परिवार की एक साथ जाँच' : 'Whole-household benefit sweep'}</strong>
                      <span>{lang === 'hi' ? 'कामगार, छात्र और माता-पिता' : 'Workers, students & parents'}</span>
                    </div>
                  </div>
                  <div className="hero-proof-mini">
                    <div><strong>30/30</strong><small>{lang === 'hi' ? 'सटीकता' : 'Personas'}</small></div>
                    <div><strong>5</strong><small>{lang === 'hi' ? 'योजनाएं' : 'Schemes'}</small></div>
                    <div><strong>0</strong><small>{lang === 'hi' ? 'निजी डेटा' : 'PII Saved'}</small></div>
                  </div>
                </div>
              </div>
            </section>

            {/* Persistent entry points for returning users */}
            <section className="mode-options-section container" aria-labelledby="mode-options-title">
              <div className="mode-options-heading" id="mode-options-title">
                {lang === 'hi' ? 'अन्य विकल्प' : 'MORE OPTIONS'}
              </div>
              <div className="mode-options-grid">
                <button
                  className="mode-option-card"
                  onClick={() => {
                    const id = cscOperatorId.trim() || 'CSC-KA-01';
                    saveAuthMode({ mode: 'csc', label: `CSC · ${id}` });
                    setView('proof');
                    setToast(lang === 'hi' ? `CSC सहायक मोड चालू: ${id}` : `CSC Helper Mode active: ${id}`);
                  }}
                >
                  <div className="mode-option-icon">🧑‍💼</div>
                  <div className="mode-option-copy">
                    <strong>{lang === 'hi' ? 'CSC सहायक मोड' : 'CSC Helper Mode'}</strong>
                    <span>{lang === 'hi' ? 'ऑपरेटर वर्कस्पेस' : 'Operator workspace'}</span>
                  </div>
                </button>
                <button className="mode-option-card" onClick={() => setShowDigiLockerModal(true)}>
                  <div className="mode-option-icon digi">🏛️</div>
                  <div className="mode-option-copy">
                    <strong>
                      DigiLocker <span className="badge badge-neutral mode-soon">{lang === 'hi' ? 'लॉगिन' : 'LOGIN'}</span>
                    </strong>
                    <span>{lang === 'hi' ? 'लॉगिन और सत्यापित प्रमाण पत्र' : 'Login & verified certificates'}</span>
                  </div>
                </button>
              </div>
            </section>

            <div className="container" ref={assistantSectionRef}>
              {/* 3-Step Visual How It Works Strip */}
              <div className="how-strip">
                <div className="how-step">
                  <div className="how-num">1</div>
                  <div>
                    <strong>{lang === 'hi' ? 'बोलें या बटन चुनें' : 'Speak or tap icons'}</strong>
                    <span>{lang === 'hi' ? 'हिंदी, हिंग्लिश या अंग्रेज़ी — पढ़ने की ज़रूरत नहीं।' : 'Hindi, Hinglish, or English — zero typing needed.'}</span>
                  </div>
                </div>
                <div className="how-step">
                  <div className="how-num">2</div>
                  <div>
                    <strong>{lang === 'hi' ? 'सत्यापित नियम जाँच' : 'Rules verify your facts'}</strong>
                    <span>{lang === 'hi' ? 'उम्र व आय की पुष्टि के बाद ही पात्रता तय होती है।' : 'Every critical number is confirmed before rules decide.'}</span>
                  </div>
                </div>
                <div className="how-step">
                  <div className="how-num">3</div>
                  <div>
                    <strong>{lang === 'hi' ? 'कागज़ सूची व CSC QR' : 'Checklist, roadmap & QR'}</strong>
                    <span>{lang === 'hi' ? 'पूरे परिवार के लिए सारांश, व्हाट्सएप व प्रिंट शीट।' : 'Exact documents, next steps & anonymous CSC handoff.'}</span>
                  </div>
                </div>
              </div>

              <div className="workspace-grid">
                {/* Left: Calm, Stable Voice Assistant */}
                <section className="assistant-card">
                  <div className="assistant-top">
                    <span className="eyebrow">
                      <span className={`status-dot ${apiOnline === 'online' ? '' : apiOnline === 'connecting' ? 'warn' : 'err'}`} />
                      {apiOnline === 'online'
                        ? t.engineLive
                        : apiOnline === 'connecting'
                          ? lang === 'hi' ? 'सर्वर तैयार हो रहा है… (~30s पहली बार)' : 'Waking up rules server… (~30s cold start)'
                          : t.engineOffline}
                    </span>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <span className="member-chip"><Users size={13} /> {relDisplay(activeMember?.relation || 'self')}</span>
                      <span className="member-chip">Q {Math.min(questionCount, 8)} / 8</span>
                    </div>
                  </div>

                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{ width: `${Math.min(100, Math.round((!nextFact ? 8 : Math.min(questionCount, 8)) / 8 * 100))}%` }}
                    />
                  </div>

                  {/* Fixed min-height slot prevents jarring layout jumps */}
                  {pendingConfirmation ? (
                    <div className="stage-slot confirm">
                      <span className="eyebrow" style={{ color: '#995206' }}><AlertTriangle size={13} /> {t.confirmEyebrow}</span>
                      <div className="stage-question">{pendingConfirmation.spoken_text}</div>
                      <div className="stage-actions">
                        <button className="primary-btn" onClick={() => handleConfirm(true)}>
                          <Check size={16} /> {t.yesCorrect}
                        </button>
                        <button className="secondary-btn" onClick={() => handleConfirm(false)}>
                          <RotateCcw size={15} /> {t.noChange}
                        </button>
                        <button className="tool-pill" onClick={() => speak(pendingConfirmation.spoken_text, speechRate, true)}>
                          <Volume2 size={14} /> {t.hearAgain}
                        </button>
                      </div>
                    </div>
                  ) : householdPrompt ? (
                    <div className="stage-slot sweep">
                      <span className="eyebrow"><Users size={13} /> {t.sweepTitle(relDisplay(householdPrompt.relation))}</span>
                      <div className="stage-question">{householdPrompt.spoken_text}</div>
                      <div className="stage-actions">
                        <button className="primary-btn" onClick={() => handleAddMember(householdPrompt.relation, householdPrompt.suggested_facts)}>
                          <Users size={16} /> {t.addRelation(relDisplay(householdPrompt.relation))}
                        </button>
                        <button className="secondary-btn" onClick={() => setHouseholdPrompt(null)}>
                          {t.noText}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="stage-slot">
                      <span className="eyebrow"><HelpCircle size={13} /> {nextFact ? t.nextQuestion : t.checkComplete}</span>
                      <div className="stage-question">{currentDisplayPrompt}</div>
                      <div className="stage-actions">
                        <button className="tool-pill" onClick={() => speak(currentDisplayPrompt, 0.9, true)}>
                          <Volume2 size={14} /> {t.readAloud}
                        </button>
                        <button className="tool-pill" onClick={() => { setSpeechRate(0.75); speak(currentDisplayPrompt, 0.75, true); }}>
                          <Play size={13} /> {t.slower}
                        </button>
                        <button className={`tool-pill ${simpleMode ? 'active' : ''}`} onClick={() => setSimpleMode((s) => !s)}>
                          <Sparkles size={13} /> {t.simpler}
                        </button>
                        {nextFact && (
                          <button className="tool-pill" onClick={() => handleSubmitText(lang === 'hi' ? 'क्यों?' : 'why?')}>
                            <CircleHelp size={14} /> {t.whyAsk}
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Stable Voice Control Bar */}
                  <div className={`voice-bar ${voiceState}`}>
                    <button
                      className={`mic-btn ${voiceState}`}
                      onClick={handleVoiceButton}
                      aria-label={voiceState === 'idle' ? 'Tap to speak' : 'Stop'}
                    >
                      {voiceState === 'listening' || voiceState === 'speaking' ? <Square size={22} /> : <Mic size={24} />}
                    </button>
                    <div className="voice-status">
                      <strong>{voiceStatusHeadline}</strong>
                      {interimTranscript ? (
                        <span className="interim-text">“{interimTranscript}”</span>
                      ) : (
                        <span>
                          {lang === 'hi'
                            ? 'लाइव ब्राउज़र स्पीच (hi-IN) · धीरे व साफ़ बोलें'
                            : 'Live browser speech (en-IN) · pause naturally when finished'}
                        </span>
                      )}
                    </div>
                    {(voiceState === 'listening' || voiceState === 'speaking') && (
                      <div className={`eq-bars ${voiceState}`} aria-hidden="true">
                        <span className="eq-bar" />
                        <span className="eq-bar" />
                        <span className="eq-bar" />
                        <span className="eq-bar" />
                        <span className="eq-bar" />
                      </div>
                    )}
                    {voiceState === 'listening' && (
                      <button className="secondary-btn" onClick={() => recognitionRef.current?.stop?.()}>
                        {lang === 'hi' ? 'भेजें' : 'Done'}
                      </button>
                    )}
                  </div>

                  <div className="voice-cmd-hint">
                    <span>{lang === 'hi' ? 'बोलकर नियंत्रित करें:' : 'Voice commands:'}</span>
                    {(lang === 'hi'
                      ? ['"फिर से बोलो"', '"धीरे बोलो"', '"सारांश"', '"English"']
                      : ['"repeat"', '"slower"', '"summary"', '"हिंदी"']
                    ).map((cmd) => (
                      <span key={cmd} className="voice-cmd-pill">{cmd}</span>
                    ))}
                  </div>

                  {/* Tap-to-answer icon chips */}
                  {!pendingConfirmation && !householdPrompt && nextFact && QUICK_OPTIONS[nextFact] && (
                    <>
                      <div className="section-mini-label">{t.orTap}</div>
                      <div className="quick-chips">
                        {QUICK_OPTIONS[nextFact].map((opt) => (
                          <button key={String(opt.value)} className="quick-chip" onClick={() => handleQuickFact(nextFact, opt.value)}>
                            <span className="quick-chip-icon">{opt.icon}</span>
                            <span>{opt.label[lang]}</span>
                          </button>
                        ))}
                      </div>
                    </>
                  )}

                  {!pendingConfirmation && !householdPrompt && !nextFact && (
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 6 }}>
                      <button className="primary-btn" onClick={() => changeView('results')}>
                        <ClipboardList size={16} /> {t.viewResultsBtn} <ArrowRight size={15} />
                      </button>
                      <button className="secondary-btn" onClick={() => handleAddMember('sister', { is_student: true })}>
                        <Users size={16} /> {t.checkSisterBtn}
                      </button>
                    </div>
                  )}

                  {/* Typed Input */}
                  <div className="composer">
                    <input
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleSubmitText();
                        }
                      }}
                      disabled={voiceState === 'processing'}
                      placeholder={t.inputPlaceholder}
                    />
                    <button className="primary-btn" onClick={() => handleSubmitText()} disabled={voiceState === 'processing' || !input.trim()}>
                      <Send size={15} />
                      <span>{voiceState === 'processing' ? '…' : t.send}</span>
                    </button>
                  </div>

                  {/* Internal Scrollable Transcript (never scrolls page!) */}
                  <div className="transcript-box">
                    <div className="section-mini-label" style={{ marginTop: 0 }}>{t.transcript}</div>
                    <div className="transcript-list" ref={transcriptBoxRef}>
                      {messages.map((m, i) => (
                        <div className={`msg ${m.from}`} key={i}>
                          <div className="msg-bubble">
                            <span>{m.text}</span>
                            {m.from === 'haq' && (
                              <button className="msg-speak" onClick={() => speak(m.text, speechRate, true)} aria-label="Listen">
                                <Volume2 size={13} />
                              </button>
                            )}
                            {m.faq?.source_url && (
                              <div style={{ marginTop: 4 }}>
                                <a href={m.faq.source_url} target="_blank" rel="noreferrer" style={{ fontSize: 12, fontWeight: 700 }}>
                                  {t.officialSource} ↗
                                </a>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Clearly labelled synthetic demo scripts */}
                  <div className="demo-bar no-print">
                    <span className="eyebrow" style={{ color: '#995206' }}><Sparkles size={12} /> {t.demoEyebrow}</span>
                    <div className="demo-grid">
                      {SYNTHETIC_DEMO_SCRIPTS.map((script) => (
                        <button key={script.id} className="demo-chip" onClick={() => handleSubmitText(script.text[lang])}>
                          <strong>{script.title[lang]}</strong>
                          <span>{script.caption[lang]}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </section>

                {/* Right: Live Results Snapshot */}
                <aside>
                  <div className="card">
                    <span className="eyebrow">{t.liveEngine}</span>
                    <h3>{t.livePulse} ({activeResults.length})</h3>
                    <div className="pulse-list">
                      {activeResults.map((r) => {
                        const meta = SCHEME_META[r.scheme_id] || { icon: '📋' };
                        return (
                          <div
                            key={r.scheme_id}
                            className="pulse-item"
                            onClick={() => { setExpandedScheme(r.scheme_id); changeView('results'); }}
                          >
                            <div className="pulse-icon">{meta.icon}</div>
                            <div className="pulse-info">
                              <strong>{r.name?.[lang] || r.name?.en || r.scheme_id}</strong>
                              <span>
                                {r.status === 'near_miss' && r.near_miss
                                  ? `${t.gapWord}: ${r.near_miss.unit === 'INR' ? '₹' : ''}${r.near_miss.gap.toLocaleString()}`
                                  : `${r.matched_conditions.length} ${t.passedWord} · ${r.unknown_conditions.length} ${t.unknownWord}`}
                              </span>
                            </div>
                            <span className={`badge badge-${r.status}`}>{statusLabel(r.status)}</span>
                          </div>
                        );
                      })}
                    </div>
                    <div style={{ display: 'grid', gap: 8, marginTop: 14 }}>
                      <button className="primary-btn" onClick={() => changeView('results')}>
                        {t.openResultsBtn} <ArrowRight size={15} />
                      </button>
                      <button className="secondary-btn" onClick={speakBenefitsSummary}>
                        <Volume2 size={15} /> {lang === 'hi' ? 'सारांश सुनें' : 'Read summary aloud'}
                      </button>
                    </div>
                  </div>

                  <div className="card">
                    <span className="eyebrow">{t.confirmedEyebrow}</span>
                    <h3>{t.confirmedTitle}</h3>
                    {Object.keys(confirmedFacts).filter((k) => k !== 'documents_have').length === 0 ? (
                      <p style={{ fontSize: 13, color: 'var(--muted)', margin: 0 }}>{t.noConfirmed}</p>
                    ) : (
                      <div className="fact-tags">
                        {Object.entries(confirmedFacts)
                          .filter(([k]) => k !== 'documents_have')
                          .map(([k, v]) => (
                            <span className="fact-tag" key={k}>
                              {FACT_LABELS[k]?.[lang] || k}:{' '}
                              {typeof v === 'boolean' ? (v ? t.yesText : t.noText) : typeof v === 'number' && k.includes('income') ? `₹${v.toLocaleString()}` : String(v)}
                            </span>
                          ))}
                      </div>
                    )}
                  </div>
                </aside>
              </div>

              {/* Public 5-Scheme Directory Section */}
              <section className="directory-section" ref={directoryRef}>
                <div className="directory-head">
                  <div>
                    <span className="eyebrow">{lang === 'hi' ? 'कवर की गई योजनाएं' : 'SCHEME DIRECTORY'}</span>
                    <h2>{lang === 'hi' ? '5 सरकारी योजनाएं जिन्हें हक़ जाँचता है' : '5 official schemes Haq checks'}</h2>
                  </div>
                  <button className="secondary-btn" onClick={() => changeView('proof')}>
                    <ShieldCheck size={15} /> {lang === 'hi' ? 'स्रोत व प्रमाण देखें' : 'Inspect sources & proof'}
                  </button>
                </div>
                <div className="scheme-dir-grid">
                  {activeResults.map((r) => {
                    const meta = SCHEME_META[r.scheme_id] || { icon: '📋', kind: { en: 'Scheme', hi: 'योजना' }, benefitTag: { en: '', hi: '' }, summary: { en: '', hi: '' } };
                    return (
                      <button
                        key={r.scheme_id}
                        className="dir-card"
                        onClick={() => { setExpandedScheme(r.scheme_id); changeView('results'); }}
                      >
                        <div className="dir-card-top">
                          <span style={{ fontSize: 26 }}>{meta.icon}</span>
                          <span className={`badge badge-${r.status}`}>{statusLabel(r.status)}</span>
                        </div>
                        <h4>{r.name?.[lang] || r.name?.en || r.scheme_id}</h4>
                        <span className="badge badge-neutral" style={{ alignSelf: 'flex-start' }}>{meta.benefitTag?.[lang]}</span>
                        <p>{meta.summary[lang]}</p>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Side-by-Side Comparison Matrix */}
              <section className="compare-section">
                <span className="eyebrow">{lang === 'hi' ? 'तुलना तालिका' : 'AT A GLANCE'}</span>
                <h2 style={{ margin: '6px 0 0', fontSize: 24, fontWeight: 800 }}>
                  {lang === 'hi' ? 'सभी 5 योजनाओं की सीधी तुलना' : 'Compare all 5 schemes side by side'}
                </h2>
                <div style={{ overflowX: 'auto' }}>
                  <table className="compare-table">
                    <thead>
                      <tr>
                        <th>{lang === 'hi' ? 'योजना' : 'Scheme'}</th>
                        <th>{lang === 'hi' ? 'प्रमुख लाभ' : 'Benefit'}</th>
                        <th>{lang === 'hi' ? 'उम्र / वर्ग' : 'Age / Group'}</th>
                        <th>{lang === 'hi' ? 'आवेदन केंद्र' : 'Apply At'}</th>
                        <th>{lang === 'hi' ? 'आपकी स्थिति' : 'Your Status'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        { id: 'eshram', age: { en: '16–59 · Unorganised worker', hi: '16–59 · असंगठित कामगार' }, where: { en: 'CSC / eshram.gov.in', hi: 'CSC / eshram.gov.in' } },
                        { id: 'pm-sym', age: { en: '18–40 · ≤ ₹15k/mo', hi: '18–40 · ≤ ₹15k/माह' }, where: { en: 'CSC / maandhan.in', hi: 'CSC / maandhan.in' } },
                        { id: 'apy', age: { en: '18–40 · Non-taxpayer', hi: '18–40 · गैर-करदाता' }, where: { en: 'Bank / Post office', hi: 'बैंक / डाकघर' } },
                        { id: 'pmsby', age: { en: '18–70 · Bank account', hi: '18–70 · बैंक खाता' }, where: { en: 'Bank / Post office', hi: 'बैंक / डाकघर' } },
                        { id: 'scholarship', age: { en: 'OBC/EBC/DNT · Student', hi: 'OBC/EBC/DNT · छात्र' }, where: { en: 'College / NSP', hi: 'कॉलेज / NSP' } },
                      ].map((row) => {
                        const found = activeResults.find((r) => r.scheme_id === row.id);
                        const meta = SCHEME_META[row.id] || { icon: '📋', benefitTag: { en: '', hi: '' } };
                        return (
                          <tr key={row.id} style={{ cursor: 'pointer' }} onClick={() => { setExpandedScheme(row.id); changeView('results'); }}>
                            <td><strong>{meta.icon} {found?.name?.[lang] || found?.name?.en || row.id}</strong></td>
                            <td>{meta.benefitTag?.[lang]}</td>
                            <td>{row.age[lang]}</td>
                            <td>{row.where[lang]}</td>
                            <td><span className={`badge badge-${found?.status || 'insufficient_information'}`}>{statusLabel(found?.status || 'insufficient_information')}</span></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Official FAQ Accordion */}
              <section className="faq-section">
                <div className="directory-head">
                  <div>
                    <span className="eyebrow">{lang === 'hi' ? 'अक्सर पूछे जाने वाले सवाल' : 'FREQUENT QUESTIONS'}</span>
                    <h2>{lang === 'hi' ? 'हक़ कैसे काम करता है?' : 'Answers you can trust'}</h2>
                  </div>
                </div>
                {[
                  {
                    q: { en: 'Does Haq use AI to decide if I qualify?', hi: 'क्या हक़ की पात्रता AI तय करता है?' },
                    a: { en: 'No. Speech and input parsing help understand your words, but eligibility is decided strictly by deterministic Python rules checked against official scheme criteria.', hi: 'नहीं। AI केवल आपकी बात समझने में मदद करता है। पात्रता का फ़ैसला केवल सत्यापित नियमों (Python rules engine) से होता है।' },
                  },
                  {
                    q: { en: 'Is my Aadhaar number or phone number saved?', hi: 'क्या मेरा आधार या फ़ोन नंबर सहेजा जाता है?' },
                    a: { en: 'Never. Haq does not ask for Aadhaar numbers, names, or phone numbers. Sessions stay in memory only and disappear when you click Reset.', hi: 'कभी नहीं। हक़ न आधार नंबर, न नाम, न फ़ोन नंबर माँगता है। सत्र केवल मेमोरी में रहता है और रीसेट दबाने पर मिट जाता है।' },
                  },
                  {
                    q: { en: 'Can I check benefits for my parents or sister too?', hi: 'क्या मैं अपने माता-पिता या बहन के लिए भी जाँच कर सकता हूँ?' },
                    a: { en: 'Yes! Mention them in voice/text (e.g. "My sister is in college" or "My father is 65") or open the Household tab. Shared family income inherits automatically.', hi: 'हाँ! बस बोलें या लिखें (जैसे "मेरी बहन कॉलेज में है" या "मेरे पिता 65 साल के हैं") या परिवार टैब खोलें। परिवार की आय अपने आप जुड़ जाती है।' },
                  },
                  {
                    q: { en: 'Is Haq an official government portal?', hi: 'क्या हक़ आधिकारिक सरकारी पोर्टल है?' },
                    a: { en: 'No. Haq gives verified rule-based guidance and document checklists. Final eligibility and applications always happen on official portals (e-Shram, Jan Suraksha, NSP) or at a CSC.', hi: 'नहीं। हक़ नियमों पर आधारित मार्गदर्शन और कागज़ों की सूची देता है। अंतिम आवेदन और फ़ैसला हमेशा आधिकारिक पोर्टल या CSC पर ही होता है।' },
                  },
                ].map((item, idx) => (
                  <div className="faq-acc-item" key={idx}>
                    <button className="faq-acc-btn" onClick={() => setOpenFaqAcc(openFaqAcc === idx ? -1 : idx)}>
                      <span>{item.q[lang]}</span>
                      {openFaqAcc === idx ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                    </button>
                    {openFaqAcc === idx && <div className="faq-acc-body">{item.a[lang]}</div>}
                  </div>
                ))}
              </section>

              {/* Floating Jump-to-Benefits CTA */}
              {counts.eligible > 0 && (
                <button className="floating-cta no-print" onClick={() => changeView('results')}>
                  <Sparkles size={16} />
                  <span>{lang === 'hi' ? `${counts.eligible} पात्र योजनाएं देखें` : `View ${counts.eligible} eligible scheme${counts.eligible === 1 ? '' : 's'}`}</span>
                  <ArrowRight size={16} />
                </button>
              )}
            </div>
          </>
        )}

        {/* ══════════ BENEFITS & ACTION PLAN ══════════ */}
        {view === 'results' && (
          <div className="container">
            <div className="page-head">
              <div>
                <span className="eyebrow"><BadgeCheck size={13} /> {t.resultsEyebrow}</span>
                <h1>{t.resultsTitle(relDisplay(activeMember?.relation || 'self'))}</h1>
                <p>{t.resultsSub}</p>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                <button className="icon-chip no-print" onClick={speakBenefitsSummary}>
                  <Volume2 size={15} /> {lang === 'hi' ? 'सारांश सुनें' : 'Read summary'}
                </button>
                <div className="results-search no-print">
                  <Search size={16} aria-hidden="true" />
                  <input
                    value={schemeSearch}
                    onChange={(e) => setSchemeSearch(e.target.value)}
                    placeholder={lang === 'hi' ? 'योजना खोजें…' : 'Search schemes…'}
                    aria-label={lang === 'hi' ? 'योजना खोजें' : 'Search schemes'}
                  />
                  {schemeSearch && <button onClick={() => setSchemeSearch('')} aria-label={lang === 'hi' ? 'खोज साफ़ करें' : 'Clear search'}><X size={14} /></button>}
                </div>
                <div className="filter-tabs no-print">
                  <button className={statusFilter === 'all' ? 'active' : ''} onClick={() => setStatusFilter('all')}>{t.filterAll} <b>{counts.all}</b></button>
                  <button className={statusFilter === 'eligible' ? 'active' : ''} onClick={() => setStatusFilter('eligible')}>{t.filterEligible} <b>{counts.eligible}</b></button>
                  <button className={statusFilter === 'near_miss' ? 'active' : ''} onClick={() => setStatusFilter('near_miss')}>{t.filterNear} <b>{counts.near_miss}</b></button>
                  <button className={statusFilter === 'not_eligible' ? 'active' : ''} onClick={() => setStatusFilter('not_eligible')}>{t.status.not_eligible} <b>{counts.not_eligible}</b></button>
                  <button className={statusFilter === 'insufficient_information' ? 'active' : ''} onClick={() => setStatusFilter('insufficient_information')}>{t.filterPending} <b>{counts.insufficient_information}</b></button>
                  <button className={statusFilter === 'saved' ? 'active' : ''} onClick={() => setStatusFilter('saved')} aria-label={lang === 'hi' ? 'सहेजी हुई योजनाएँ दिखाएँ' : 'Show saved schemes'}><Bookmark size={13} /> <b>{counts.saved}</b></button>
                </div>
              </div>
            </div>

            {/* Executive Benefit Impact Strip */}
            {(() => {
              const eligibleSchemes = activeResults.filter((r) => r.status === 'eligible');
              const eligibleDocs = eligibleSchemes.flatMap((r) => r.document_status || []);
              const uniqueDocs = new Map(eligibleDocs.map((d) => [d.id, d.status === 'have']));
              const totalUnique = uniqueDocs.size;
              const readyUnique = [...uniqueDocs.values()].filter(Boolean).length;
              const readinessPct = totalUnique ? Math.round((readyUnique / totalUnique) * 100) : 0;
              const familyEligible = members.reduce((sum, m) => sum + m.results.filter((r) => r.status === 'eligible').length, 0);
              const protection = [
                eligibleSchemes.some((r) => r.scheme_id === 'pm-sym') ? (lang === 'hi' ? '₹3k/माह पेंशन' : '₹3k/mo Pension') : null,
                eligibleSchemes.some((r) => r.scheme_id === 'pmsby') ? (lang === 'hi' ? '₹2L दुर्घटना बीमा' : '₹2L Accident Cover') : null,
              ].filter(Boolean).join(' · ');
              return (
                <div className="impact-strip">
                  <div className="impact-tile">
                    <span>{lang === 'hi' ? 'पात्र योजनाएं' : 'Schemes Matched'}</span>
                    <strong>{counts.eligible} / {counts.all}</strong>
                    <small>{counts.near_miss > 0 ? `${counts.near_miss} ${t.nearMissWord}` : (lang === 'hi' ? 'नियमों से सत्यापित' : 'Verified by rules')}</small>
                  </div>
                  <div className="impact-tile light">
                    <span>{lang === 'hi' ? 'कागज़ तैयारी' : 'Document Readiness'}</span>
                    <strong>{totalUnique ? `${readinessPct}%` : '—'}</strong>
                    <small>{totalUnique ? `${readyUnique} / ${totalUnique} ${lang === 'hi' ? 'कागज़ तैयार' : 'ready to carry'}` : (lang === 'hi' ? 'जाँच के बाद दिखता है' : 'Check eligible schemes')}</small>
                  </div>
                  <div className="impact-tile light">
                    <span>{lang === 'hi' ? 'प्रमुख सुरक्षा लाभ' : 'Key Protection'}</span>
                    <strong style={{ fontSize: 17 }}>{protection || (lang === 'hi' ? 'पात्रता जाँचें' : 'Complete check')}</strong>
                    <small>{lang === 'hi' ? 'आधिकारिक योजना नियमों के अनुसार' : 'Per official scheme terms'}</small>
                  </div>
                  <div className="impact-tile light">
                    <span>{lang === 'hi' ? 'पूरे परिवार के लाभ' : 'Household Total'}</span>
                    <strong>{familyEligible}</strong>
                    <small>{members.length || 1} {lang === 'hi' ? 'सदस्य जाँचे गए' : `member${(members.length || 1) === 1 ? '' : 's'} checked`}</small>
                  </div>
                </div>
              );
            })()}

            {whatIfPreview && (
              <div className="whatif-banner no-print">
                <Sparkles size={17} />
                <span>
                  {t.whatIfActive} <strong>{FACT_LABELS[whatIfPreview.fact]?.[lang] || whatIfPreview.fact}</strong> = <strong>{String(whatIfPreview.value)}</strong>. {t.whatIfNote}
                </span>
                <button className="secondary-btn" onClick={() => setWhatIfPreview(null)}>{t.exitPreview}</button>
              </div>
            )}

            {/* Unified Master Document Vault across ALL eligible schemes */}
            {(() => {
              const elig = activeResults.filter((r) => r.status === 'eligible');
              if (!elig.length) return null;
              const docMap = new Map();
              for (const s of elig) {
                for (const d of s.document_status || []) {
                  if (!docMap.has(d.id)) docMap.set(d.id, { id: d.id, status: d.status, count: 0 });
                  docMap.get(d.id).count += 1;
                }
              }
              const list = [...docMap.values()].sort((a, b) => b.count - a.count);
              const ready = list.filter((d) => d.status === 'have').length;
              return (
                <div className="vault-card no-print">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                    <div>
                      <span className="eyebrow">{lang === 'hi' ? 'मास्टर कागज़ सूची' : 'UNIFIED DOCUMENT VAULT'}</span>
                      <strong style={{ display: 'block', fontSize: 16, marginTop: 2 }}>
                        {lang === 'hi'
                          ? `इन ${list.length} कागज़ों को एक बार CSC ले जाएं — सभी ${elig.length} पात्र योजनाएं हो जाएंगी।`
                          : `Carry these ${list.length} documents once to cover all ${elig.length} eligible scheme${elig.length === 1 ? '' : 's'}.`}
                      </strong>
                    </div>
                    <span className="badge badge-eligible">{ready} / {list.length} {lang === 'hi' ? 'तैयार' : 'ready'}</span>
                  </div>
                  <div className="vault-grid">
                    {list.map((doc) => {
                      const dm = DOCUMENT_META[doc.id] || { icon: '📄', label: { en: doc.id, hi: doc.id }, obtain: { en: 'CSC', hi: 'CSC' } };
                      return (
                        <button
                          key={doc.id}
                          className={`doc-item ${doc.status === 'have' ? 'have' : ''}`}
                          style={{ marginBottom: 0 }}
                          onClick={() => handleToggleDocument(doc.id, doc.status)}
                        >
                          <span style={{ fontSize: 19 }}>{doc.status === 'have' ? '✅' : dm.icon}</span>
                          <div>
                            <strong>{dm.label[lang]}</strong>
                            <span>{lang === 'hi' ? `${doc.count} योजनाओं में उपयोगी` : `Used by ${doc.count} scheme${doc.count === 1 ? '' : 's'}`}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {activeActions.unlock_suggestions?.[0] && (
              <div className="unlock-banner">
                <Sparkles size={19} />
                <div>
                  <strong>{t.bestUnlock}</strong> {t.unlockPrefix}{' '}
                  <strong>{UNLOCK_HINTS[activeActions.unlock_suggestions[0].hint]?.[lang] || activeActions.unlock_suggestions[0].hint}</strong> {t.unlockMid}{' '}
                  <strong>{activeActions.unlock_suggestions[0].unlocks_count}</strong>{' '}
                  {t.unlockSuffix(activeActions.unlock_suggestions[0].unlocks_count)}
                </div>
              </div>
            )}

            {counts.saved > 0 && (
              <div className="shortlist-strip no-print">
                <div>
                  <span className="eyebrow"><Bookmark size={13} /> {lang === 'hi' ? 'आपकी छोटी सूची' : 'Your shortlist'}</span>
                  <strong>
                    {lang === 'hi'
                      ? `${counts.saved} योजनाएँ सहेजी गईं · पहले हरे निशान वाली योजना से शुरू करें।`
                      : `${counts.saved} scheme${counts.saved === 1 ? '' : 's'} saved · start with the one marked eligible.`}
                  </strong>
                </div>
                <button className="secondary-btn" onClick={() => setStatusFilter('saved')}>
                  {lang === 'hi' ? 'सहेजी हुई देखें' : 'View saved'}
                </button>
              </div>
            )}

            <div className="results-grid">
              <div>
                {filteredResults.map((scheme) => {
                  const meta = SCHEME_META[scheme.scheme_id] || { icon: '📋', accent: 'teal', benefitTag: { en: '', hi: '' }, summary: { en: '', hi: '' }, where: { en: 'CSC', hi: 'CSC' } };
                  const isOpen = expandedScheme === scheme.scheme_id;
                  const failedCond = scheme.conditions?.find((c) => c.outcome === 'fail');
                  const whatIfTarget = Array.isArray(failedCond?.required) ? failedCond.required[0] : failedCond?.required;
                  const name = scheme.name?.[lang] || scheme.name?.en || scheme.scheme_id;
                  const speakText = `${name}. ${statusLabel(scheme.status)}. ${meta.summary[lang] || ''}`;
                  const mock = mockStatusMap[scheme.scheme_id];

                  return (
                    <article key={scheme.scheme_id} className={`scheme-card status-${scheme.status}`}>
                      <div className="scheme-top" onClick={() => setExpandedScheme(isOpen ? '' : scheme.scheme_id)}>
                        <div className={`scheme-icon ${meta.accent}`}>{meta.icon}</div>
                        <div className="scheme-head">
                          <div className="scheme-badges">
                            <span className={`badge badge-${scheme.status}`}>{statusLabel(scheme.status)}</span>
                            {meta.benefitTag?.[lang] && <span className="badge badge-neutral">{meta.benefitTag[lang]}</span>}
                            {scheme.verified === false && <span className="badge badge-demo">{t.draftBadge}</span>}
                          </div>
                          <h3>{name}</h3>
                          <p>{meta.summary[lang]}</p>
                          {scheme.status === 'near_miss' && scheme.near_miss && (
                            <div className="gap-callout">
                              <AlertTriangle size={14} />
                              <span>
                                {scheme.near_miss.unit === 'INR'
                                  ? lang === 'hi'
                                    ? `सीमा से ₹${scheme.near_miss.gap.toLocaleString()} अधिक — आय प्रमाण पत्र से जाँचें।`
                                    : `₹${scheme.near_miss.gap.toLocaleString()} over limit — verify with certificate.`
                                  : `${scheme.near_miss.gap} ${scheme.near_miss.unit === 'years' ? (lang === 'hi' ? 'साल' : 'years') : ''} ${lang === 'hi' ? 'बाहर' : 'outside threshold'}.`}
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="scheme-actions-right no-print">
                          <button
                            className={`icon-btn ${savedSchemes.includes(scheme.scheme_id) ? 'is-saved' : ''}`}
                            onClick={(e) => { e.stopPropagation(); toggleSavedScheme(scheme.scheme_id); }}
                            aria-label={savedSchemes.includes(scheme.scheme_id) ? (lang === 'hi' ? 'छोटी सूची से हटाएँ' : 'Remove from shortlist') : (lang === 'hi' ? 'छोटी सूची में सहेजें' : 'Save to shortlist')}
                            title={savedSchemes.includes(scheme.scheme_id) ? (lang === 'hi' ? 'सहेजा गया' : 'Saved') : (lang === 'hi' ? 'सहेजें' : 'Save')}
                          >
                            <Bookmark size={16} fill={savedSchemes.includes(scheme.scheme_id) ? 'currentColor' : 'none'} />
                          </button>
                          <button className="icon-btn" onClick={(e) => { e.stopPropagation(); speak(speakText, 0.9, true); }} aria-label="Listen">
                            <Volume2 size={16} />
                          </button>
                          <div className="icon-btn">{isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}</div>
                        </div>
                      </div>

                      {isOpen && (
                        <div className="scheme-body">
                          <div>
                            <div className="col-title">{t.whyOutcome}</div>
                            {(scheme.conditions || []).map((c) => (
                              <div className={`cond-row ${c.outcome}`} key={c.condition_id}>
                                {c.outcome === 'pass' ? <CheckCircle2 size={16} /> : c.outcome === 'fail' ? <X size={16} /> : <CircleHelp size={16} />}
                                <span>
                                  {CONDITION_LABELS[c.condition_id]?.[lang] || c.condition_id}
                                  {c.outcome === 'fail' && c.gap != null ? ` (${t.gapWord}: ${c.gap})` : ''}
                                </span>
                              </div>
                            ))}
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                              {scheme.status === 'near_miss' && failedCond && (
                                <button className="secondary-btn no-print" onClick={() => handleWhatIf(failedCond.fact, whatIfTarget)}>
                                  <Sparkles size={14} /> {t.tryWhatIf} ({String(whatIfTarget)})
                                </button>
                              )}
                              <button className="secondary-btn no-print" onClick={() => handleMockStatus(scheme.scheme_id)}>
                                <BadgeCheck size={14} /> {t.checkMockStatus}
                              </button>
                            </div>
                            {mock && (
                              <div className="faq-box csc" style={{ marginTop: 10 }}>
                                <strong>⚠️ {t.mockTitle}</strong>
                                <div>{mock.reference_id} · {mock.stage}</div>
                                <div style={{ fontSize: 12 }}>{mock.message}</div>
                              </div>
                            )}
                          </div>

                          <div>
                            <div className="col-title">{t.docChecklist}</div>
                            {(() => {
                              const docs = scheme.document_status || [];
                              const readyCount = docs.filter((d) => d.status === 'have').length;
                              const pct = docs.length ? Math.round((readyCount / docs.length) * 100) : 0;
                              return (
                                <div className="doc-readiness">
                                  <div className="doc-readiness-row">
                                    <span>{lang === 'hi' ? 'कागज़ तैयारी' : 'Document readiness'}</span>
                                    <span>{readyCount} / {docs.length}</span>
                                  </div>
                                  <div className="progress-track" style={{ marginBottom: 0 }}>
                                    <div className="progress-fill" style={{ width: `${pct}%` }} />
                                  </div>
                                </div>
                              );
                            })()}
                            {(scheme.document_status || []).map((doc) => {
                              const dm = DOCUMENT_META[doc.id] || { icon: '📄', label: { en: doc.id, hi: doc.id }, obtain: { en: 'CSC', hi: 'CSC' } };
                              return (
                                <button
                                  key={doc.id}
                                  className={`doc-item ${doc.status === 'have' ? 'have' : ''}`}
                                  onClick={() => handleToggleDocument(doc.id, doc.status)}
                                >
                                  <span style={{ fontSize: 18 }}>{doc.status === 'have' ? '✅' : dm.icon}</span>
                                  <div>
                                    <strong>{dm.label[lang]}</strong>
                                    <span>{doc.status === 'have' ? t.markedReady : `${t.getAt} ${dm.obtain[lang]}`}</span>
                                  </div>
                                </button>
                              );
                            })}
                            <div style={{ fontSize: 13, marginTop: 8, color: 'var(--ink-secondary)' }}>
                              <strong>{t.whereToGo}</strong> {meta.where[lang]}
                            </div>
                            <div className="claim-tracker no-print" title="Saved locally in your browser only">
                              {[
                                { id: 'todo', en: 'To apply', hi: 'आवेदन बाकी' },
                                { id: 'applied', en: 'Applied', hi: 'आवेदन किया' },
                                { id: 'received', en: 'Got it ✓', hi: 'लाभ मिला ✓' },
                              ].map((st) => {
                                const current = claimStatus[scheme.scheme_id] || 'todo';
                                return (
                                  <button
                                    key={st.id}
                                    className={`${current === st.id ? 'active' : ''} ${st.id === 'received' ? 'received' : ''}`}
                                    onClick={() => updateClaimStatus(scheme.scheme_id, st.id)}
                                  >
                                    {st[lang]}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="scheme-foot">
                            <span>
                              {t.verifiedLabel} <strong>{scheme.last_verified}</strong> · {t.reviewByLabel} <strong>{scheme.review_by}</strong>
                            </span>
                            <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                              <button className="link-btn no-print" onClick={() => setReportScheme(scheme.scheme_id)}>
                                <Flag size={12} style={{ marginRight: 3, verticalAlign: 'middle' }} /> {t.reportError}
                              </button>
                              <a href={scheme.source_url} target="_blank" rel="noreferrer">
                                {t.officialSource} <ExternalLink size={13} />
                              </a>
                            </div>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
                {!filteredResults.length && (
                  <div className="card empty-results">
                    <Search size={20} />
                    <strong>{lang === 'hi' ? 'कोई योजना नहीं मिली' : 'No schemes found'}</strong>
                    <span>{lang === 'hi' ? 'दूसरा शब्द आज़माएँ या फ़िल्टर हटाएँ।' : 'Try another search term or switch the filter.'}</span>
                    <button className="secondary-btn" onClick={() => { setSchemeSearch(''); setStatusFilter('all'); }}>
                      {lang === 'hi' ? 'फ़िल्टर साफ़ करें' : 'Clear filters'}
                    </button>
                  </div>
                )}
              </div>

              <aside className="no-print">
                <div className="card">
                  <span className="eyebrow">{t.roadmapEyebrow}</span>
                  <h3>{t.roadmapTitle}</h3>
                  {(activeActions.roadmap || []).slice(0, 3).map((step, idx) => (
                    <div className="roadmap-step" key={step.id}>
                      <div className="step-num">{idx + 1}</div>
                      <div>
                        <strong>{lang === 'hi' ? (step.title_hi || step.title) : step.title}</strong>
                        <span>
                          {step.documents?.length
                            ? `${t.carryLabel} ${step.documents.map((d) => DOCUMENT_META[d]?.label?.[lang] || d).join(', ')}`
                            : t.visitPortal}
                        </span>
                      </div>
                    </div>
                  ))}
                  <div style={{ display: 'grid', gap: 8, marginTop: 14 }}>
                    <button className="primary-btn" onClick={openShareModal}><MessageCircle size={16} /> {t.shareRoadmap}</button>
                    <button className="secondary-btn" onClick={downloadIcs}><CalendarPlus size={16} /> {t.saveReminder}</button>
                  </div>
                </div>

                <div className="card">
                  <span className="eyebrow">{t.faqEyebrow}</span>
                  <h3>{t.faqTitle}</h3>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      style={{ flex: 1, minWidth: 0, height: 42, border: '1.5px solid var(--line-strong)', borderRadius: 10, padding: '0 12px' }}
                      value={faqInput}
                      onChange={(e) => setFaqInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleAskFaq()}
                      placeholder={t.faqPlaceholder}
                    />
                    <button className="primary-btn" onClick={() => handleAskFaq()}><Send size={15} /></button>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                    {t.faqSamples.map((sample) => (
                      <button key={sample} className="tool-pill" onClick={() => handleAskFaq(sample)}>{sample}</button>
                    ))}
                  </div>
                  {faqAnswer && (
                    <div className={`faq-box ${faqAnswer.fallback_to_csc ? 'csc' : ''}`}>
                      <strong style={{ display: 'block', marginBottom: 4 }}>
                        {faqAnswer.fallback_to_csc ? `⚠️ ${t.faqCsc}` : `✅ ${t.faqVerified}`}
                      </strong>
                      <div>{faqAnswer.answer}</div>
                      {faqAnswer.source_url && (
                        <a href={faqAnswer.source_url} target="_blank" rel="noreferrer" style={{ display: 'inline-block', marginTop: 6, fontSize: 12, fontWeight: 700 }}>
                          {t.officialSource} ↗
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </aside>
            </div>
          </div>
        )}

        {/* ══════════ HOUSEHOLD ══════════ */}
        {view === 'household' && (
          <div className="container">
            <div className="page-head">
              <div>
                <span className="eyebrow"><Users size={13} /> {t.householdEyebrow}</span>
                <h1>{t.householdTitle}</h1>
                <p>{t.householdSub}</p>
              </div>
              <button className="primary-btn" onClick={openShareModal}><Download size={16} /> {t.familySummaryBtn}</button>
            </div>

            <div className="card">
              <span className="eyebrow">{t.addFamilyEyebrow}</span>
              <div className="relation-grid">
                {RELATION_OPTIONS.map((rel) => (
                  <button
                    key={rel.id}
                    className="relation-btn"
                    onClick={() => handleAddMember(rel.id, ['sister', 'brother', 'daughter', 'son'].includes(rel.id) ? { is_student: true } : {})}
                  >
                    <span>{rel.icon}</span>
                    <span>{rel.label[lang]}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="family-grid">
              {members.map((m) => {
                const elig = m.results.filter((r) => r.status === 'eligible').length;
                const near = m.results.filter((r) => r.status === 'near_miss').length;
                const isActive = m.member_id === activeMemberId;
                return (
                  <div key={m.member_id} className={`member-card ${isActive ? 'active' : ''}`}>
                    <div className="member-card-head">
                      <div>
                        <h3>{relDisplay(m.relation)}</h3>
                        <span style={{ fontSize: 12, color: 'var(--muted)' }}>{elig} {t.eligibleWord} · {near} {t.nearMissWord}</span>
                      </div>
                      {isActive ? <span className="badge badge-eligible">{t.activeBadge}</span> : (
                        <button className="secondary-btn" onClick={() => { handleSelectMember(m.member_id); changeView('talk'); }}>
                          {t.continueCheck}
                        </button>
                      )}
                    </div>
                    {m.results.map((r) => (
                      <div className="mini-scheme" key={r.scheme_id}>
                        <span>{SCHEME_META[r.scheme_id]?.icon} {r.name?.[lang] || r.name?.en}</span>
                        <span className={`badge badge-${r.status}`}>{statusLabel(r.status)}</span>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ══════════ PROOF & SCALE ══════════ */}
        {view === 'proof' && (
          <div className="container">
            <div className="page-head">
              <div>
                <span className="eyebrow"><ShieldCheck size={13} /> {t.proofEyebrow}</span>
                <h1>{t.proofTitle}</h1>
                <p>{t.proofSub}</p>
              </div>
              <button className="secondary-btn" onClick={loadProofData}><RotateCcw size={15} /> {t.refreshBtn}</button>
            </div>

            <div className="metrics-row">
              <div className="metric-card"><span>{t.metricPersona}</span><strong>{personaProof ? `${personaProof.passed}/${personaProof.total}` : '—'}</strong><small>{t.metricPersonaSub}</small></div>
              <div className="metric-card"><span>{t.metricSessions}</span><strong>{operatorMetrics?.sessions ?? '—'}</strong><small>{t.metricSessionsSub}</small></div>
              <div className="metric-card"><span>{t.metricMembers}</span><strong>{operatorMetrics?.members ?? '—'}</strong><small>{t.metricMembersSub}</small></div>
              <div className="metric-card"><span>{t.metricSchemes}</span><strong>{schemesMeta.length || 5}</strong><small>{t.metricSchemesSub(schemesMeta.filter((s) => s.verified !== false).length, schemesMeta.length || 5)}</small></div>
            </div>

            <div className="proof-grid">
              <div className="card">
                <span className="eyebrow">{t.benchEyebrow}</span>
                <h3>{t.benchTitle}</h3>
                <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 0 }}>{t.benchDesc}</p>
                <button className="primary-btn" onClick={runBenchmark} disabled={benchmarkLoading}>
                  <Sparkles size={15} /> {benchmarkLoading ? t.benchRunning : t.benchBtn}
                </button>
                {benchmarkData && (
                  <div style={{ marginTop: 12, display: 'grid', gap: 8 }}>
                    <div className="faq-box"><strong>{t.benchHaq}</strong> {benchmarkData.haq.correct}/{benchmarkData.haq.total} · {t.benchNoClaims}</div>
                    <div className={`faq-box ${benchmarkData.plain_llm.available ? '' : 'csc'}`}>
                      <strong>Plain LLM ({benchmarkData.plain_llm.model}):</strong>{' '}
                      {benchmarkData.plain_llm.available ? `${benchmarkData.plain_llm.correct}/${benchmarkData.plain_llm.total}` : benchmarkData.plain_llm.reason}
                    </div>
                  </div>
                )}
              </div>

              <div className="card">
                <span className="eyebrow">{t.operatorEyebrow}</span>
                <h3>{t.operatorTitle}</h3>
                <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 0 }}>{t.operatorDesc}</p>
                <div style={{ display: 'grid', gap: 6, fontSize: 13 }}>
                  <div><strong>{t.matchedLabel}</strong> {Object.entries(operatorMetrics?.matched_schemes || {}).map(([k, v]) => `${k}: ${v}`).join(', ') || t.completeSessionHint}</div>
                  <div><strong>{t.nearLabel}</strong> {Object.entries(operatorMetrics?.near_miss_schemes || {}).map(([k, v]) => `${k}: ${v}`).join(', ') || t.noneYet}</div>
                  <div><strong>{t.missingDocsLabel}</strong> {Object.entries(operatorMetrics?.common_missing_documents || {}).map(([k, v]) => `${DOCUMENT_META[k]?.label?.[lang] || k}: ${v}`).join(', ') || t.noneYet}</div>
                </div>
              </div>

              <div className="card">
                <span className="eyebrow"><Wrench size={12} /> {t.studioEyebrow}</span>
                <h3>{t.studioTitle}</h3>
                <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 0 }}>{t.studioDesc}</p>
                <textarea className="studio-textarea" value={studioJson} onChange={(e) => setStudioJson(e.target.value)} />
                <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                  <button className="primary-btn" onClick={validateStudio}>{t.validateBtn}</button>
                  {studioResult?.valid && <button className="secondary-btn" onClick={downloadRuleJson}><Download size={15} /> {t.downloadRuleBtn}</button>}
                </div>
                {studioResult && (
                  <div className={`faq-box ${studioResult.valid ? '' : 'csc'}`}>
                    <strong>{studioResult.valid ? `✅ ${t.studioValid}` : `⚠️ ${t.studioInvalid}`}</strong>
                    {studioResult.errors?.length > 0 && <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>{studioResult.errors.map((err, i) => <li key={i}>{err}</li>)}</ul>}
                  </div>
                )}
              </div>

              <div className="card">
                <span className="eyebrow"><BookOpen size={12} /> {t.sourcesEyebrow}</span>
                <h3>{t.sourcesTitle}</h3>
                {schemesMeta.map((s) => (
                  <div className="mini-scheme" key={s.scheme_id}>
                    <div>
                      <strong>{s.name?.[lang] || s.name?.en}</strong>
                      <div style={{ fontSize: 11, color: 'var(--muted)' }}>{t.verifiedLabel} {s.last_verified} · {t.reviewByLabel} {s.review_by}</div>
                    </div>
                    <a href={s.source_url} target="_blank" rel="noreferrer" style={{ fontWeight: 700, fontSize: 12, textDecoration: 'none' }}>{t.officialSource} ↗</a>
                  </div>
                ))}
                <div className="faq-box csc" style={{ marginTop: 12 }}>
                  <strong>{t.kannadaTitle}</strong>
                  <div>{t.kannadaBody}</div>
                </div>
              </div>
            </div>

            {personaProof && (
              <div className="card" style={{ marginTop: 18 }}>
                <span className="eyebrow">{t.personaLogEyebrow}</span>
                <h3>{personaProof.passed} / {personaProof.total}</h3>
                <div style={{ overflowX: 'auto', maxHeight: 280 }}>
                  <table className="persona-table">
                    <thead><tr><th>{t.personaColId}</th><th>{t.personaColLabel}</th><th>{t.personaColExpected}</th><th>{t.personaColActual}</th><th>{t.personaColResult}</th></tr></thead>
                    <tbody>
                      {personaProof.rows.map((row) => (
                        <tr key={row.id}><td>{row.id}</td><td>{row.label}</td><td>{statusLabel(row.expected)}</td><td>{statusLabel(row.actual)}</td><td>{row.pass ? `✅ ${t.passWord}` : `❌ ${t.failWord}`}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* ───── Clean Public Website Footer ───── */}
      <footer className="site-footer no-print">
        <div className="footer-inner">
          <div>
            <strong>{lang === 'hi' ? 'हक़ — सत्यापित लाभ मार्गदर्शक' : 'Haq — Verified Benefits Navigator'}</strong>
            <div style={{ fontSize: 12, color: '#9ab9be', marginTop: 3 }}>
              {lang === 'hi'
                ? 'यह केवल मार्गदर्शन है, सरकारी अंतिम फ़ैसला नहीं। कोई आधार या फ़ोन नंबर सहेजा नहीं जाता।'
                : 'Guidance only, not an official government decision. Zero Aadhaar or phone numbers stored.'}
            </div>
          </div>
          <div className="footer-links">
            <a href="https://www.eshram.gov.in/faqs" target="_blank" rel="noreferrer">e-Shram ↗</a>
            <a href="https://www.labour.gov.in/offerings/schemes-and-services/details/pm-sym-QTOzATMtQWa" target="_blank" rel="noreferrer">PM-SYM ↗</a>
            <a href="https://www.jansuraksha.gov.in/" target="_blank" rel="noreferrer">Jan Suraksha (APY/PMSBY) ↗</a>
            <a href="https://scholarships.gov.in/" target="_blank" rel="noreferrer">NSP ↗</a>
          </div>
        </div>
      </footer>

      {/* Mobile Nav */}
      <nav className="mobile-nav no-print">
        <button className={view === 'talk' ? 'active' : ''} onClick={() => changeView('talk')}><Mic size={19} /><span>{t.mobileTalk}</span></button>
        <button className={view === 'results' ? 'active' : ''} onClick={() => changeView('results')}><ClipboardList size={19} /><span>{t.mobileResults}</span></button>
        <button className={view === 'household' ? 'active' : ''} onClick={() => changeView('household')}><Users size={19} /><span>{t.mobileHousehold}</span></button>
        <button className={view === 'proof' ? 'active' : ''} onClick={() => changeView('proof')}><ShieldCheck size={19} /><span>{t.mobileProof}</span></button>
      </nav>

      {/* ───── SonyLIV-Style Household Profile Picker Overlay ───── */}
      {showProfilePicker && (
        <div className="profile-backdrop no-print" onClick={() => setShowProfilePicker(false)}>
          <div className="profile-picker-card" onClick={(e) => e.stopPropagation()}>
            <button
              className="modal-close"
              style={{ background: 'rgba(255,255,255,0.12)', color: '#fff' }}
              onClick={() => setShowProfilePicker(false)}
              aria-label="Close"
            >
              <X size={18} />
            </button>
            <span className="eyebrow" style={{ color: '#7ee8d6' }}>
              <Users size={13} /> {lang === 'hi' ? 'हक़ परिवार प्रोफ़ाइल' : 'HAQ HOUSEHOLD PROFILES'}
            </span>
            <h1>{lang === 'hi' ? 'आज किसके लिए लाभ जाँच रहे हैं?' : 'Who is checking benefits today?'}</h1>
            <p>
              {lang === 'hi'
                ? 'हर सदस्य के लिए अलग पात्रता और कागज़ों की सूची — परिवार की आय अपने आप जुड़ जाती है।'
                : 'Separate checks & checklists for every family member — shared household income carries over automatically.'}
            </p>

            <div className="avatar-grid">
              {members.map((m, idx) => {
                const elig = m.results.filter((r) => r.status === 'eligible').length;
                const isAct = m.member_id === activeMemberId;
                return (
                  <button
                    key={m.member_id}
                    className={`avatar-tile ${isAct ? 'active' : ''}`}
                    onClick={async () => {
                      await handleSelectMember(m.member_id);
                      setShowProfilePicker(false);
                      changeView('talk');
                    }}
                  >
                    <div className={`avatar-box tone-${idx % 4}`}>
                      <span>{relationIcon(m.relation)}</span>
                      <span className="avatar-count">{elig}</span>
                    </div>
                    <strong>{relDisplay(m.relation)}</strong>
                    <small>{elig} {t.eligibleWord}</small>
                  </button>
                );
              })}

              <button className="avatar-tile" onClick={() => setShowAddMemberInPicker((v) => !v)}>
                <div className="avatar-box tone-add">+</div>
                <strong>{lang === 'hi' ? 'नया सदस्य' : 'Add Profile'}</strong>
                <small>{lang === 'hi' ? 'बहन, पिता, माँ…' : 'Sister, parent…'}</small>
              </button>
            </div>

            {showAddMemberInPicker && (
              <div style={{ maxWidth: 680, margin: '0 auto 24px', background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.16)', borderRadius: 16, padding: 16 }}>
                <div className="relation-grid" style={{ marginTop: 0 }}>
                  {RELATION_OPTIONS.map((rel) => (
                    <button
                      key={rel.id}
                      className="relation-btn"
                      onClick={async () => {
                        setShowAddMemberInPicker(false);
                        setShowProfilePicker(false);
                        await handleAddMember(rel.id, ['sister', 'brother', 'daughter', 'son'].includes(rel.id) ? { is_student: true } : {});
                      }}
                    >
                      <span>{rel.icon}</span>
                      <span>{rel.label[lang]}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button className="primary-btn" onClick={() => { setShowProfilePicker(false); setShowAuthModal(true); }}>
                <ShieldCheck size={16} />
                {lang === 'hi' ? 'साइन-इन / सत्यापन विकल्प' : 'Verification & Sign-In Options'}
              </button>
              <button
                className="secondary-btn"
                style={{ background: 'rgba(255,255,255,0.1)', color: '#fff', borderColor: 'rgba(255,255,255,0.28)' }}
                onClick={() => setShowProfilePicker(false)}
              >
                {lang === 'hi' ? `जारी रखें (${authBadge.label})` : `Continue (${authBadge.label})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ───── Sleek Start-of-Journey Sign-In & Verification Gate ───── */}
      {showAuthModal && (
        <div className="auth-gate-backdrop no-print">
          <div className="auth-gate-card" onClick={(e) => e.stopPropagation()}>
            {/* Left Brand Panel */}
            <div className="auth-gate-brand">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                  <div className="brand-mark" style={{ width: 46, height: 46, fontSize: 21 }}>हक़</div>
                  <div>
                    <div style={{ fontSize: 22, fontWeight: 800, color: '#fff', lineHeight: 1.05 }}>{lang === 'hi' ? 'हक़' : 'Haq'}</div>
                    <div style={{ fontSize: 11.5, color: '#9ed6ce' }}>{t.brandSub}</div>
                  </div>
                </div>
                <h1>
                  {lang === 'hi' ? (
                    <>आपका हक़, आपकी <span>अपनी आवाज़</span> में।</>
                  ) : (
                    <>Every entitlement, in <span>your own voice.</span></>
                  )}
                </h1>
                <p>
                  {lang === 'hi'
                    ? '5 सरकारी योजनाओं की सटीक नियम-आधारित जाँच, हिंदी और अंग्रेज़ी में — न आधार नंबर चाहिए, न अनुमान।'
                    : 'Verified eligibility for 5 official schemes in Hindi and English — zero Aadhaar required, zero guessing.'}
                </p>
              </div>
              <div className="auth-gate-points">
                <div>✓ {lang === 'hi' ? '30/30 पर्सोना जाँच में सटीक' : '30/30 verified deterministic rules engine'}</div>
                <div>✓ {lang === 'hi' ? 'पूरे परिवार के लिए एक साथ प्रोफ़ाइल' : 'Household profile picker for family'}</div>
                <div>✓ {lang === 'hi' ? 'गोपनीय · केवल डिवाइस मेमोरी में सत्र' : 'Private · zero Aadhaar or phone stored'}</div>
              </div>
            </div>

            {/* Right Sign-In Panel */}
            <div className="auth-gate-form">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span className="eyebrow"><ShieldCheck size={13} /> {lang === 'hi' ? 'स्वागत है' : 'SIGN IN TO BEGIN'}</span>
                <div className="lang-toggle" role="group" aria-label="Language switch">
                  <button className={lang === 'en' ? 'active' : ''} onClick={() => switchLanguage('en')}>EN</button>
                  <button className={lang === 'hi' ? 'active' : ''} onClick={() => switchLanguage('hi')}>हिं</button>
                </div>
              </div>

              <h2>{lang === 'hi' ? 'अपना प्रोफ़ाइल शुरू करें' : 'Continue to Haq'}</h2>
              <p style={{ margin: '0 0 6px', fontSize: 13.5, color: 'var(--muted)' }}>
                {lang === 'hi'
                  ? 'Google से जुड़ें या बिना किसी लॉग-इन के सीधे गोपनीय अतिथि मोड में आगे बढ़ें।'
                  : 'Sign in with Google or continue privately as a guest — no account is required.'}
              </p>

              {/* Official Google Sign-In Button */}
              {GOOGLE_CLIENT_ID ? (
                <div className="auth-google-slot">
                  <div ref={googleBtnRef} />
                </div>
              ) : (
                <button
                  className="auth-option"
                  onClick={() => {
                    saveAuthMode({ mode: 'google_setup', label: 'Google (Setup pending)' });
                    setShowAuthModal(false);
                    setShowProfilePicker(true);
                    setToast(
                      lang === 'hi'
                        ? 'Google OAuth चालू करने के लिए Vercel में VITE_GOOGLE_CLIENT_ID जोड़ें।'
                        : 'Add VITE_GOOGLE_CLIENT_ID in Vercel (as Config) to enable live Google Sign-In.'
                    );
                  }}
                >
                  <div className="auth-option-icon">G</div>
                  <div>
                    <strong>Continue with Google <span className="badge badge-demo" style={{ fontSize: 9, padding: '2px 6px' }}>CONFIG</span></strong>
                    <span>{lang === 'hi' ? 'Vercel में VITE_GOOGLE_CLIENT_ID जोड़ें' : 'Add VITE_GOOGLE_CLIENT_ID in Vercel'}</span>
                  </div>
                </button>
              )}

              <button
                className="primary-btn"
                style={{ width: '100%', padding: '13px 18px' }}
                onClick={() => {
                  saveAuthMode({ mode: 'guest', label: lang === 'hi' ? 'अतिथि · निजी' : 'Guest · Zero PII' });
                  setShowAuthModal(false);
                  setShowProfilePicker(true);
                  setToast(lang === 'hi' ? 'गोपनीय अतिथि मोड चालू है।' : 'Guest Zero-PII Mode active.');
                }}
              >
                <LockKeyhole size={16} />
                <span>{lang === 'hi' ? 'अतिथि के रूप में जारी रखें (सबसे निजी)' : 'Continue as Guest (Zero PII)'}</span>
              </button>

              <div className="auth-divider">{lang === 'hi' ? 'अन्य विकल्प' : 'More options'}</div>

              <div className="auth-grid" style={{ margin: 0 }}>
                <button
                  className="auth-option"
                  onClick={() => {
                    const id = cscOperatorId.trim() || 'CSC-KA-01';
                    saveAuthMode({ mode: 'csc', label: `CSC · ${id}` });
                    setShowAuthModal(false);
                    setShowProfilePicker(true);
                    setToast(lang === 'hi' ? `CSC सहायक मोड चालू: ${id}` : `CSC Helper Mode active: ${id}`);
                  }}
                >
                  <div className="auth-option-icon">🧑‍💼</div>
                  <div>
                    <strong>{lang === 'hi' ? 'CSC सहायक मोड' : 'CSC Helper Mode'}</strong>
                    <span>{lang === 'hi' ? 'ऑपरेटर सत्र टैग' : 'Operator workspace'}</span>
                  </div>
                </button>

                <button
                  className="auth-option"
                  onClick={() => setShowDigiLockerModal(true)}
                  aria-label={lang === 'hi' ? 'DigiLocker के बारे में जानें' : 'Learn about DigiLocker integration'}
                >
                  <div className="auth-option-icon">🏛️</div>
                  <div>
                    <strong>DigiLocker <span className="badge badge-neutral" style={{ fontSize: 9, padding: '2px 5px' }}>{lang === 'hi' ? 'लॉगिन' : 'LOGIN'}</span></strong>
                    <span>{lang === 'hi' ? 'प्रमाण पत्र ऑटो-सत्यापन' : 'Verified certificates'}</span>
                  </div>
                </button>
              </div>

              {/* Real Working QR Profile Restore */}
              <div className="faq-box" style={{ marginTop: 4, padding: 11 }}>
                <strong style={{ display: 'block', marginBottom: 6, fontSize: 12.5 }}>
                  📷 {lang === 'hi' ? 'पुराने Haq QR कोड से प्रोफ़ाइल वापस लाएं' : 'Restore profiles from a Haq QR code'}
                </strong>
                <div style={{ display: 'flex', gap: 7 }}>
                  <input
                    style={{ flex: 1, minWidth: 0, height: 36, border: '1px solid var(--line-strong)', borderRadius: 8, padding: '0 10px', fontSize: 13 }}
                    value={qrImportInput}
                    onChange={(e) => setQrImportInput(e.target.value)}
                    placeholder={lang === 'hi' ? 'QR टेक्स्ट पेस्ट करें…' : 'Paste Haq QR code text…'}
                  />
                  <button className="secondary-btn" style={{ padding: '0 14px', height: 36 }} onClick={handleImportQr}>
                    {lang === 'hi' ? 'लोड करें' : 'Restore'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Share / QR Modal */}
      {showShare && (
        <div className="modal-backdrop no-print" onClick={() => setShowShare(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowShare(false)}><X size={18} /></button>
            <span className="eyebrow"><ShieldCheck size={13} /> {t.shareEyebrow}</span>
            <h2 style={{ margin: '6px 0' }}>{t.shareTitle}</h2>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>{t.shareDesc}</p>
            <pre className="summary-pre">{summaryData?.text || t.loadingSummary}</pre>
            {qrData?.qr_text && (
              <div className="qr-wrap">
                <QRCodeCanvas value={qrData.qr_text} size={156} includeMargin />
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>{t.qrNote}</span>
              </div>
            )}
            <div className="modal-actions">
              {summaryData?.whatsapp_url && (
                <a className="whatsapp-btn" href={summaryData.whatsapp_url} target="_blank" rel="noreferrer"><MessageCircle size={16} /> {t.whatsappBtn}</a>
              )}
              <button className="primary-btn" onClick={() => window.print()}><Printer size={16} /> {t.printBtn}</button>
              <button className="secondary-btn" onClick={() => { navigator.clipboard?.writeText(summaryData?.text || ''); setToast(lang === 'hi' ? 'सारांश कॉपी हो गया।' : 'Summary copied.'); }}><ClipboardList size={15} /> {t.copyBtn}</button>
              <button className="secondary-btn" onClick={downloadIcs}><CalendarPlus size={15} /> {t.reminderBtn}</button>
            </div>
          </div>
        </div>
      )}

      {/* DigiLocker roadmap modal */}
      {showDigiLockerModal && (
        <div className="modal-backdrop no-print" onClick={() => setShowDigiLockerModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowDigiLockerModal(false)} aria-label={lang === 'hi' ? 'बंद करें' : 'Close'}><X size={18} /></button>
            <span className="eyebrow">🏛️ {lang === 'hi' ? 'DigiLocker लॉगिन' : 'DigiLocker login'}</span>
            <h2 style={{ margin: '6px 0' }}>{lang === 'hi' ? 'DigiLocker में लॉगिन करें' : 'Log in with DigiLocker'}</h2>
            <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--muted)' }}>
              {lang === 'hi'
                ? 'आधिकारिक DigiLocker साइन-इन एक नए टैब में खुलेगा। अपना OTP या सुरक्षा PIN केवल DigiLocker की सरकारी वेबसाइट पर दर्ज करें।'
                : 'The official DigiLocker sign-in will open in a new tab. Enter your OTP or security PIN only on the official DigiLocker website.'}
            </p>
            <div className="faq-box">
              <strong>{lang === 'hi' ? 'दस्तावेज़ सुरक्षित रखें' : 'Keep your documents safe'}</strong>
              <div style={{ marginTop: 6, fontSize: 13 }}>
                {lang === 'hi'
                  ? 'Haq आपसे DigiLocker पासवर्ड, OTP या PIN नहीं मांगेगा। लॉगिन के बाद इस टैब पर लौटकर अपनी Haq दस्तावेज़ सूची जारी रखें।'
                  : 'Haq will never ask for your DigiLocker password, OTP, or PIN. After signing in, return to this tab to continue your Haq document checklist.'}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
              <a className="primary-btn" href="https://www.digilocker.gov.in/web/login" target="_blank" rel="noreferrer">
                {lang === 'hi' ? 'DigiLocker लॉगिन खोलें' : 'Open DigiLocker login'} <ExternalLink size={15} />
              </a>
              <button className="secondary-btn" onClick={() => setShowDigiLockerModal(false)}>{lang === 'hi' ? 'बंद करें' : 'Close'}</button>
            </div>          </div>
        </div>
      )}

      {/* Report Issue Modal */}
      {reportScheme && (
        <div className="modal-backdrop no-print" onClick={() => setReportScheme(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setReportScheme(null)}><X size={18} /></button>
            <span className="eyebrow"><Flag size={13} /> {t.reportEyebrow}</span>
            <h2 style={{ margin: '6px 0' }}>{t.reportTitle(reportScheme)}</h2>
            <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--muted)' }}>{t.reportDesc}</p>
            <textarea className="studio-textarea" style={{ minHeight: 100 }} value={reportNote} onChange={(e) => setReportNote(e.target.value)} placeholder={t.reportPlaceholder} />
            <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
              <button className="primary-btn" onClick={submitReport}>{t.reportSubmit}</button>
              <button className="secondary-btn" onClick={() => setReportScheme(null)}>{t.cancelBtn}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
