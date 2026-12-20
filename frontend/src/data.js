export const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

export const UNLOCK_HINTS = {
  'verified income': { en: 'verified income certificate', hi: 'सत्यापित आय प्रमाण पत्र' },
  'income certificate': { en: 'family income certificate', hi: 'परिवार आय प्रमाण पत्र' },
  'savings bank account': { en: 'savings bank / post office account', hi: 'बचत बैंक या डाकघर खाता' },
};

export const SCHEME_META = {
  eshram: {
    icon: '🛠️',
    accent: 'teal',
    benefitTag: { en: 'Free Registration', hi: 'मुफ़्त पंजीकरण' },
    kind: { en: 'Registration', hi: 'पंजीकरण' },
    summary: {
      en: 'National database registration for unorganised workers aged 16–59.',
      hi: '16–59 साल के असंगठित कामगारों का राष्ट्रीय पंजीकरण।',
    },
    where: {
      en: 'Nearest CSC or eshram.gov.in (free on portal)',
      hi: 'नज़दीकी CSC या eshram.gov.in (पोर्टल पर मुफ़्त)',
    },
  },
  'pm-sym': {
    icon: '🌱',
    accent: 'indigo',
    benefitTag: { en: '₹3,000 / mo Pension', hi: '₹3,000 / माह पेंशन' },
    kind: { en: 'Pension scheme', hi: 'पेंशन योजना' },
    summary: {
      en: 'Assured ₹3,000/month pension after age 60 for eligible unorganised workers.',
      hi: 'पात्र असंगठित कामगारों को 60 साल के बाद ₹3,000/माह की पेंशन।',
    },
    where: {
      en: 'Nearest Common Service Centre (CSC) or maandhan.in',
      hi: 'नज़दीकी CSC या maandhan.in',
    },
  },
  apy: {
    icon: '🏦',
    accent: 'teal',
    benefitTag: { en: '₹1k–₹5k / mo Pension', hi: '₹1k–₹5k / माह पेंशन' },
    kind: { en: 'Pension scheme', hi: 'पेंशन योजना' },
    summary: {
      en: 'Atal Pension Yojana: guaranteed pension for non-taxpayer account holders aged 18–40.',
      hi: 'अटल पेंशन योजना: 18–40 साल के गैर-आयकर दाता खाताधारकों के लिए गारंटीड पेंशन।',
    },
    where: {
      en: 'Your bank branch or post office (jansuraksha.gov.in)',
      hi: 'आपकी बैंक शाखा या डाकघर (jansuraksha.gov.in)',
    },
  },
  pmsby: {
    icon: '🛡️',
    accent: 'indigo',
    benefitTag: { en: '₹2 Lakh Cover · ₹20/yr', hi: '₹2 लाख बीमा · ₹20/साल' },
    kind: { en: 'Accident insurance', hi: 'दुर्घटना बीमा' },
    summary: {
      en: '₹2 lakh accidental death/disability cover for bank account holders aged 18–70.',
      hi: '18–70 साल के बैंक खाताधारकों को ₹20/साल में ₹2 लाख का दुर्घटना बीमा कवर।',
    },
    where: {
      en: 'Your bank branch or post office (jansuraksha.gov.in)',
      hi: 'आपकी बैंक शाखा या डाकघर (jansuraksha.gov.in)',
    },
  },
  scholarship: {
    icon: '🎓',
    accent: 'amber',
    benefitTag: { en: 'Post-matric Aid', hi: 'कॉलेज छात्रवृत्ति' },
    kind: { en: 'Scholarship', hi: 'छात्रवृत्ति' },
    summary: {
      en: 'Central criteria sourced; Karnataka state deadline & procedure still need review.',
      hi: 'केंद्रीय नियम दर्ज हैं; कर्नाटक की प्रक्रिया व तारीख़ की समीक्षा बाकी है।',
    },
    where: {
      en: 'College scholarship desk / scholarships.gov.in (NSP)',
      hi: 'कॉलेज छात्रवृत्ति डेस्क / scholarships.gov.in (NSP)',
    },
  },
};

export const CONDITION_LABELS = {
  age_range: { en: 'Age 16 to 59 years', hi: 'उम्र 16 से 59 साल' },
  entry_age: { en: 'Entry age 18 to 40 years', hi: 'प्रवेश उम्र 18 से 40 साल' },
  apy_age: { en: 'Age 18 to 40 years', hi: 'उम्र 18 से 40 साल' },
  pmsby_age: { en: 'Age 18 to 70 years', hi: 'उम्र 18 से 70 साल' },
  bank_account: { en: 'Has savings bank / post office account', hi: 'बचत बैंक या डाकघर खाता है' },
  monthly_income: { en: 'Monthly income ₹15,000 or less', hi: 'मासिक आय ₹15,000 या कम' },
  unorganised_worker: { en: 'Works in unorganised sector', hi: 'असंगठित क्षेत्र में काम' },
  no_epfo_esic: { en: 'Not an EPFO / ESIC member', hi: 'EPFO / ESIC सदस्य नहीं' },
  no_nps: { en: 'Not an NPS member', hi: 'NPS सदस्य नहीं' },
  not_income_tax_payer: { en: 'Does not pay income tax', hi: 'आयकर दाता नहीं' },
  student_status: { en: 'Currently in post-matric / college study', hi: 'कॉलेज या पोस्ट-मैट्रिक पढ़ाई' },
  category: { en: 'Category OBC, EBC, or DNT', hi: 'वर्ग OBC, EBC या DNT' },
  annual_family_income: { en: 'Family annual income ₹2.5 lakh or less', hi: 'परिवार की सालाना आय ₹2.5 लाख या कम' },
};

export const DOCUMENT_META = {
  aadhaar: {
    icon: '🪪',
    label: { en: 'Aadhaar Card', hi: 'आधार कार्ड' },
    obtain: { en: 'UIDAI Aadhaar Seva Kendra / CSC', hi: 'आधार सेवा केंद्र / CSC' },
  },
  aadhaar_linked_mobile: {
    icon: '📱',
    label: { en: 'Aadhaar-linked Mobile Number', hi: 'आधार से जुड़ा मोबाइल नंबर' },
    obtain: { en: 'Link at Aadhaar Seva Kendra or post office', hi: 'आधार केंद्र या डाकघर में लिंक कराएं' },
  },
  bank_account: {
    icon: '🏦',
    label: { en: 'Bank Account with IFSC', hi: 'IFSC सहित बैंक खाता' },
    obtain: { en: 'Any bank branch or Jan Dhan account', hi: 'किसी भी बैंक शाखा या जन धन से खोलें' },
  },
  savings_bank_passbook: {
    icon: '📒',
    label: { en: 'Savings Bank Passbook', hi: 'बचत बैंक पासबुक' },
    obtain: { en: 'Your bank branch (free update)', hi: 'अपनी बैंक शाखा से लें' },
  },
  mobile_phone: {
    icon: '📞',
    label: { en: 'Active Mobile Phone', hi: 'चालू मोबाइल फ़ोन' },
    obtain: { en: 'Keep your active SIM for OTP', hi: 'OTP के लिए चालू सिम साथ रखें' },
  },
  income_certificate: {
    icon: '📄',
    label: { en: 'Family Income Certificate', hi: 'परिवार आय प्रमाण पत्र' },
    obtain: { en: 'Tehsil / Nadakacheri / CSC portal', hi: 'तहसील / नाडकचेरी / CSC पोर्टल' },
  },
  category_certificate: {
    icon: '📋',
    label: { en: 'Caste / Category Certificate', hi: 'जाति / वर्ग प्रमाण पत्र' },
    obtain: { en: 'Tehsil / Revenue office / CSC', hi: 'तहसील / राजस्व कार्यालय / CSC' },
  },
  bonafide_certificate: {
    icon: '🏫',
    label: { en: 'Bonafide / Student ID', hi: 'बोनाफाइड / कॉलेज आईडी' },
    obtain: { en: 'Your college or institute office', hi: 'अपने कॉलेज कार्यालय से लें' },
  },
};

export const FACT_LABELS = {
  age: { en: 'Age', hi: 'उम्र' },
  monthly_income: { en: 'Monthly income', hi: 'मासिक आय' },
  annual_family_income: { en: 'Family annual income', hi: 'परिवार सालाना आय' },
  category: { en: 'Category', hi: 'वर्ग' },
  is_unorganised_worker: { en: 'Unorganised worker', hi: 'असंगठित कामगार' },
  is_student: { en: 'Studying in college', hi: 'कॉलेज छात्र' },
  is_epf_esic_member: { en: 'EPFO / ESIC member', hi: 'पीएफ / ESIC' },
  is_nps_member: { en: 'NPS member', hi: 'NPS' },
  is_income_tax_payer: { en: 'Income tax payer', hi: 'आयकर दाता' },
  has_bank_account: { en: 'Bank account', hi: 'बैंक खाता' },
};

export const QUICK_OPTIONS = {
  has_bank_account: [
    { label: { en: 'Yes, I have a bank / post office account', hi: 'हाँ, बैंक या डाकघर खाता है' }, value: true, icon: '🏦' },
    { label: { en: 'No, I do not have one yet', hi: 'नहीं, अभी खाता नहीं है' }, value: false, icon: '✖️' },
  ],
  is_unorganised_worker: [
    { label: { en: 'Yes (Construction / Gig / Daily wage)', hi: 'हाँ (मज़दूर / डिलीवरी / दिहाड़ी)' }, value: true, icon: '🛠️' },
    { label: { en: 'No (Govt / Salaried PF job)', hi: 'नहीं (सरकारी / PF नौकरी)' }, value: false, icon: '🏢' },
  ],
  age: [
    { label: { en: '17 years', hi: '17 साल' }, value: 17, icon: '🧑' },
    { label: { en: '24 years', hi: '24 साल' }, value: 24, icon: '👷' },
    { label: { en: '41 years', hi: '41 साल' }, value: 41, icon: '🧔' },
    { label: { en: '65 years', hi: '65 साल' }, value: 65, icon: '👴' },
  ],
  monthly_income: [
    { label: { en: '₹10,000 / mo', hi: '₹10,000 / माह' }, value: 10000, icon: '💵' },
    { label: { en: '₹14,000 / mo', hi: '₹14,000 / माह' }, value: 14000, icon: '💵' },
    { label: { en: '₹15,000 / mo', hi: '₹15,000 / माह' }, value: 15000, icon: '⚖️' },
    { label: { en: '₹16,000 / mo', hi: '₹16,000 / माह' }, value: 16000, icon: '📈' },
  ],
  annual_family_income: [
    { label: { en: '₹1.5 lakh / yr', hi: '₹1.5 लाख / साल' }, value: 150000, icon: '🏠' },
    { label: { en: '₹2.0 lakh / yr', hi: '₹2.0 लाख / साल' }, value: 200000, icon: '🏠' },
    { label: { en: '₹2.5 lakh / yr', hi: '₹2.5 लाख / साल' }, value: 250000, icon: '⚖️' },
    { label: { en: '₹2.52 lakh / yr', hi: '₹2.52 लाख / साल' }, value: 252000, icon: '📈' },
  ],
  category: [
    { label: { en: 'OBC', hi: 'OBC (अन्य पिछड़ा वर्ग)' }, value: 'OBC', icon: '🏷️' },
    { label: { en: 'SC', hi: 'SC (अनुसूचित जाति)' }, value: 'SC', icon: '🏷️' },
    { label: { en: 'ST', hi: 'ST (अनुसूचित जनजाति)' }, value: 'ST', icon: '🏷️' },
    { label: { en: 'EBC / DNT', hi: 'EBC / DNT' }, value: 'EBC', icon: '🏷️' },
    { label: { en: 'General', hi: 'General (सामान्य)' }, value: 'GENERAL', icon: '🏷️' },
  ],
  is_student: [
    { label: { en: 'Yes, studying in college', hi: 'हाँ, कॉलेज में पढ़ रहे हैं' }, value: true, icon: '🎓' },
    { label: { en: 'No, not studying', hi: 'नहीं, पढ़ नहीं रहे' }, value: false, icon: '✖️' },
  ],
  is_epf_esic_member: [
    { label: { en: 'No PF / ESIC', hi: 'नहीं, पीएफ/ESIC नहीं है' }, value: false, icon: '✅' },
    { label: { en: 'Yes, I have PF / ESIC', hi: 'हाँ, पीएफ/ESIC है' }, value: true, icon: '🏦' },
  ],
  is_nps_member: [
    { label: { en: 'No NPS account', hi: 'नहीं, NPS नहीं है' }, value: false, icon: '✅' },
    { label: { en: 'Yes, I have NPS', hi: 'हाँ, NPS है' }, value: true, icon: '🏦' },
  ],
  is_income_tax_payer: [
    { label: { en: 'No, I do not pay tax', hi: 'नहीं, टैक्स नहीं भरता' }, value: false, icon: '✅' },
    { label: { en: 'Yes, I pay income tax', hi: 'हाँ, टैक्स भरता हूँ' }, value: true, icon: '🧾' },
  ],
};

export const RELATION_OPTIONS = [
  { id: 'sister', icon: '👩🏻‍🎓', label: { en: 'Sister', hi: 'बहन' } },
  { id: 'brother', icon: '👨🏻‍🎓', label: { en: 'Brother', hi: 'भाई' } },
  { id: 'mother', icon: '👵🏽', label: { en: 'Mother', hi: 'माँ' } },
  { id: 'father', icon: '👴🏽', label: { en: 'Father', hi: 'पिता' } },
  { id: 'daughter', icon: '👧🏽', label: { en: 'Daughter', hi: 'बेटी' } },
  { id: 'son', icon: '👦🏽', label: { en: 'Son', hi: 'बेटा' } },
  { id: 'spouse', icon: '💑', label: { en: 'Spouse', hi: 'जीवनसाथी' } },
];

export const SYNTHETIC_DEMO_SCRIPTS = [
  {
    id: 'worker_eligible',
    title: { en: 'Worker (All 4 schemes)', hi: 'कामगार (4 योजनाएं)' },
    caption: { en: '24 yr worker, ₹14k/mo, bank account, no PF/NPS/tax', hi: '24 साल मज़दूर, ₹14k/माह, बैंक खाता, पीएफ/टैक्स नहीं' },
    text: {
      en: 'Main 24 saal ka construction worker hoon, mahine ka chaudah hazaar kamata hoon, bank account hai, no EPF, no NPS, no income tax',
      hi: 'मैं 24 साल का मज़दूर हूँ, महीने की कमाई चौदह हज़ार है, बैंक खाता है, पीएफ नहीं है, NPS नहीं है, टैक्स नहीं भरता',
    },
  },
  {
    id: 'worker_nearmiss',
    title: { en: 'PM-SYM Near-Miss (₹16k)', hi: 'PM-SYM नज़दीकी चूक (₹16k)' },
    caption: { en: 'Shows exact ₹1,000 gap + What-If simulation', hi: 'ठीक ₹1,000 का अंतर + What-If' },
    text: {
      en: 'I am 24 years old construction worker earning 16000 per month, bank account hai, no EPF, no NPS, no income tax',
      hi: 'मैं 24 साल का मज़दूर हूँ, महीने की कमाई 16000 है, बैंक खाता है, पीएफ नहीं है, NPS नहीं है, टैक्स नहीं भरता',
    },
  },
  {
    id: 'faq_pmsby',
    title: { en: 'PMSBY Insurance FAQ', hi: 'PMSBY बीमा सवाल' },
    caption: { en: '₹2 lakh cover for ₹20/year — verified answer', hi: '₹20/साल में ₹2 लाख कवर — सत्यापित जवाब' },
    text: {
      en: 'Tell me about PMSBY accident insurance',
      hi: 'PMSBY दुर्घटना बीमा के बारे में बताएं',
    },
  },
  {
    id: 'household_sister',
    title: { en: 'Household Trigger', hi: 'परिवार सदस्य ट्रिगर' },
    caption: { en: 'Pre-fills separate profile for sister in college', hi: 'कॉलेज में बहन के लिए अलग प्रोफ़ाइल' },
    text: {
      en: 'My sister is studying in college',
      hi: 'मेरी बहन कॉलेज में पढ़ रही है',
    },
  },
];

export const SAMPLE_STUDIO_RULE = `{
  "scheme_id": "state_skill_stipend_demo",
  "name": {"en": "State Skill Stipend (Draft)", "hi": "राज्य कौशल वजीफा (ड्राफ्ट)"},
  "verified": false,
  "source_url": "https://example.gov.in/skill-stipend",
  "last_verified": "2026-12-20",
  "review_by": "2027-03-20",
  "reviewer": "Pending second reviewer",
  "conditions": [
    {"id": "age_limit", "fact": "age", "op": "between", "value": [18, 35], "mandatory": true, "near_miss_margin": 2},
    {"id": "worker_flag", "fact": "is_unorganised_worker", "op": "is_true", "value": true, "mandatory": true}
  ],
  "documents": ["aadhaar", "bank_account"]
}`;

export function buildIcsReminder(title, description) {
  const tomorrow = new Date(Date.now() + 86400000);
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${tomorrow.getUTCFullYear()}${pad(tomorrow.getUTCMonth() + 1)}${pad(tomorrow.getUTCDate())}T093000Z`;
  const end = `${tomorrow.getUTCFullYear()}${pad(tomorrow.getUTCMonth() + 1)}${pad(tomorrow.getUTCDate())}T103000Z`;
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Haq//Benefits Navigator//EN',
    'BEGIN:VEVENT',
    `UID:haq-${Date.now()}@local`,
    `DTSTART:${stamp}`,
    `DTEND:${end}`,
    `SUMMARY:${title.replace(/\n/g, ' ')}`,
    `DESCRIPTION:${description.replace(/\n/g, '\\n')}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}
