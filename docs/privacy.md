# Privacy Note — हक़ · Haq

## Plain-language summary (English)

- **What Haq does NOT ask for or store:** Aadhaar numbers, names, phone numbers, home addresses, bank account numbers, or contacts.
- **What stays in your session:** Coarse eligibility facts you confirm (age, income amount, category, whether you have a bank account or study in college) plus documents you tick as `Have`/`Missing`.
- **How long it lasts:** By default, sessions live **in memory only** and vanish when you click **Reset** or the server restarts. If a deployment enables optional short-lived persistence (`HAQ_SESSION_DB`), sessions auto-expire after **30 minutes** (`HAQ_SESSION_TTL_SECONDS`).
- **Voice & audio disclosure:** When you tap the microphone using **browser Web Speech API** (Chrome/Edge), the browser sends audio to its speech provider for transcription. Audio is **not** saved by Haq. Typed input and tap-to-answer icon buttons never send audio anywhere.
- **QR handoff:** The QR code contains only coarse facts (`age`, `category`, `is_student`, `is_unorganised_worker`) — no name, Aadhaar, or phone number — and carries a 30-minute expiry note.
- **Guidance only:** Haq provides rule-based guidance, not an official government decision.

## सरल भाषा में गोपनीयता सूचना (हिंदी)

- **हक़ क्या नहीं माँगता या सहेजता:** आधार नंबर, नाम, फ़ोन नंबर, पता, बैंक खाता नंबर या संपर्क सूची।
- **सत्र में क्या रहता है:** केवल वे जानकारी जो आप स्वयं पक्की करते हैं (उम्र, आय, वर्ग, बैंक खाता है या नहीं, कॉलेज छात्र हैं या नहीं) और आपके द्वारा टिक किए गए कागज़।
- **कितने समय तक रहता है:** सामान्य रूप से आपका सत्र केवल **मेमोरी** में रहता है और **रीसेट** दबाने पर तुरंत मिट जाता है।
- **आवाज़ (ऑडियो) की स्पष्ट सूचना:** जब आप Chrome/Edge में **माइक** दबाते हैं, तो ब्राउज़र आवाज़ को टेक्स्ट में बदलने के लिए अपनी स्पीच सेवा का उपयोग करता है। हक़ आपका ऑडियो सेव नहीं करता। **टाइप करने या बड़े बटन चुनने** पर कोई ऑडियो कहीं नहीं भेजा जाता।
- **केवल मार्गदर्शन:** हक़ नियमों पर आधारित मार्गदर्शन देता है, सरकारी अंतिम फ़ैसला नहीं।
