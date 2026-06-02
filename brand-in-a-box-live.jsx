import { useState, useEffect } from "react";

// ============================================================
//  🔑 API KEY — paste yours between the quotes below
//  Get one free at: https://console.anthropic.com
//  IMPORTANT: This artifact runs in your browser only.
//  Never share or publish code with your key hardcoded.
// ============================================================
const ANTHROPIC_API_KEY = ""; // ← paste key here, e.g. "sk-ant-..."

// ============================================================
//  SYSTEM PROMPT — forces Claude to return clean JSON every time
// ============================================================
const SYSTEM_PROMPT = `You are a world-class brand strategist, creative director, and copywriter with 20 years of experience.

A user has submitted their brand brief. Generate a complete brand identity kit.

CRITICAL OUTPUT RULES — you MUST follow these exactly:
1. Respond with ONLY a single valid JSON object. No preamble, no explanation, no markdown, no code fences, no trailing text.
2. The very first character of your response must be { and the very last must be }
3. Every field below is required. Never null, never empty string.
4. All hex values must be valid 6-character hex codes starting with # (e.g. #2C3E50).
5. Font names must be real fonts available on Google Fonts.
6. Be creative, specific, and original — no generic placeholder copy.

Return exactly this JSON structure:
{
  "tagline": "punchy brand tagline under 10 words",
  "manifesto": "2-3 sentence brand manifesto in first person plural (we/our), specific to their niche and audience",
  "palette": [
    { "hex": "#XXXXXX", "name": "color name", "role": "Primary" },
    { "hex": "#XXXXXX", "name": "color name", "role": "Accent" },
    { "hex": "#XXXXXX", "name": "color name", "role": "Secondary" },
    { "hex": "#XXXXXX", "name": "color name", "role": "Background" }
  ],
  "fonts": {
    "heading": "Google Fonts heading font name",
    "body": "Google Fonts body font name",
    "pairing_note": "one sentence explaining why this pairing works for this brand"
  },
  "captions": [
    { "platform": "Instagram", "hook": "attention-grabbing opening line", "body": "full caption under 150 chars with relevant hashtags" },
    { "platform": "LinkedIn", "hook": "professional opening hook", "body": "full caption under 150 chars, professional tone" },
    { "platform": "X", "hook": "punchy tweet-style opening", "body": "full caption under 140 chars, sharp and direct" }
  ]
}`;

// ============================================================
//  HELPERS
// ============================================================
const BRAND_PERSONALITIES = [
  { id: "bold", label: "Bold & Confident", icon: "⚡", desc: "Commanding presence" },
  { id: "minimal", label: "Clean & Minimal", icon: "◻", desc: "Less is more" },
  { id: "luxury", label: "Luxury & Refined", icon: "◆", desc: "Premium at every touch" },
  { id: "playful", label: "Playful & Fun", icon: "★", desc: "Joy in every pixel" },
  { id: "earthy", label: "Natural & Earthy", icon: "◉", desc: "Grounded & authentic" },
  { id: "edgy", label: "Edgy & Rebellious", icon: "▲", desc: "Break the mold" },
];

const LOADING_STEPS = [
  "Reading your brand DNA...",
  "Analyzing your audience...",
  "Curating your color palette...",
  "Selecting typography...",
  "Writing your tagline...",
  "Crafting social copy...",
  "Assembling your brand kit...",
];

function isLight(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 155;
}

function hexToRgb(hex) {
  try {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `${r}, ${g}, ${b}`;
  } catch { return "201, 169, 81"; }
}

function buildUserPrompt(answers) {
  return `Here is the user's brand brief:

- Business name / niche: ${answers.business || "Not specified"}
- Target audience: ${answers.audience || "Not specified"}
- Brand personality: ${answers.personality || "bold"}
- Core product or service: ${answers.product || "Not specified"}
- Brand superpower / vibe: ${answers.vibe || "Not specified"}

Generate a complete brand identity kit for this brand. Be specific, creative, and tailored to their exact niche and audience. Do not use generic copy.`;
}

// ============================================================
//  MAIN COMPONENT
// ============================================================
export default function BrandInABoxLive() {
  const [apiKey, setApiKey] = useState(ANTHROPIC_API_KEY);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({ business: "", audience: "", personality: "", product: "", vibe: "" });
  const [loadingIdx, setLoadingIdx] = useState(0);
  const [brand, setBrand] = useState(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(null);
  const [activeCaption, setActiveCaption] = useState(0);

  // Loading animation
  useEffect(() => {
    if (step !== 6) return;
    setLoadingIdx(0);
    const iv = setInterval(() => setLoadingIdx(i => Math.min(i + 1, LOADING_STEPS.length - 1)), 600);
    return () => clearInterval(iv);
  }, [step]);

  // API call
  useEffect(() => {
    if (step !== 6) return;
    const key = apiKey.trim();
    if (!key) { setError("No API key provided. Please enter your Anthropic API key."); setStep(8); return; }

    (async () => {
      try {
        const res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": key,
            "anthropic-version": "2023-06-01",
            "anthropic-dangerous-direct-browser-access": "true",
          },
          body: JSON.stringify({
            model: "claude-sonnet-4-20250514",
            max_tokens: 1500,
            system: SYSTEM_PROMPT,
            messages: [{ role: "user", content: buildUserPrompt(answers) }],
          }),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData?.error?.message || `API error ${res.status}`);
        }

        const data = await res.json();
        const raw = data.content?.[0]?.text || "";

        // Strip any accidental markdown fences
        const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
        const parsed = JSON.parse(cleaned);

        // Validate required fields
        if (!parsed.tagline || !parsed.palette || !parsed.fonts || !parsed.captions) {
          throw new Error("Incomplete response from AI. Please try again.");
        }

        setBrand(parsed);
        setStep(7);
      } catch (e) {
        setError(e.message || "Something went wrong. Please try again.");
        setStep(8);
      }
    })();
  }, [step]);

  const copy = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  const fontsUrl = brand
    ? `https://fonts.googleapis.com/css2?family=${encodeURIComponent(brand.fonts.heading)}:wght@400;700&family=${encodeURIComponent(brand.fonts.body)}:wght@300;400;500&family=Playfair+Display:ital,wght@0,400;0,700;1,400&family=DM+Sans:wght@300;400;500;600&display=swap`
    : "https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,700;1,400&family=DM+Sans:wght@300;400;500;600&display=swap";

  const BASE = { fontFamily: "'DM Sans', sans-serif", background: "#09090F", minHeight: "100vh", color: "#F0EDE6" };

  // ── STEP 0: API KEY GATE ──────────────────────────────────
  if (step === 0) return (
    <div style={{ ...BASE, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "2rem" }}>
      <link rel="stylesheet" href={fontsUrl} />
      <style>{`
        @keyframes fadeUp { from { opacity:0; transform:translateY(16px); } to { opacity:1; transform:translateY(0); } }
        @keyframes spin { to { transform:rotate(360deg); } }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.5} }
        .swatch-wrap:hover .swatch-reveal { opacity:1!important; }
        .swatch-wrap:hover { transform:scale(1.04)!important; }
        input::placeholder { color:#3A3A4A; }
        textarea::placeholder { color:#3A3A4A; }
        textarea:focus, input:focus { outline:none; border-color:rgba(201,169,81,0.55)!important; }
      `}</style>
      <div style={{ maxWidth: 520, width: "100%", animation: "fadeUp 0.5s ease" }}>
        <div style={{ textAlign: "center", marginBottom: 40 }}>
          <div style={{ display: "inline-block", background: "rgba(201,169,81,0.1)", border: "1px solid rgba(201,169,81,0.3)", borderRadius: 100, padding: "6px 18px", color: "#C9A951", fontSize: 12, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 20 }}>◆ Brand-in-a-Box · Live AI</div>
          <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: "clamp(2rem,6vw,3rem)", fontWeight: 700, margin: "0 0 12px", lineHeight: 1.1 }}>Connect your API key</h1>
          <p style={{ color: "#7070  80", fontSize: 15, lineHeight: 1.6, margin: 0, fontWeight: 300 }}>Your key is used only in this browser session — it's never stored or sent anywhere except directly to Anthropic.</p>
        </div>

        <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 16, padding: "28px" }}>
          <label style={{ display: "block", color: "#8B8B9A", fontSize: 12, letterSpacing: "0.07em", textTransform: "uppercase", marginBottom: 10 }}>Anthropic API Key</label>
          <input
            type="password"
            value={apiKey}
            onChange={e => setApiKey(e.target.value)}
            placeholder="sk-ant-api03-..."
            style={{ width: "100%", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 10, padding: "14px 16px", color: "#F0EDE6", fontSize: 15, fontFamily: "monospace", boxSizing: "border-box" }}
          />
          <p style={{ color: "#4A4A5A", fontSize: 12, margin: "10px 0 0", lineHeight: 1.5 }}>
            Get a free key at <span style={{ color: "#C9A951" }}>console.anthropic.com</span> → API Keys → Create Key
          </p>
        </div>

        <div style={{ marginTop: 16, background: "rgba(201,169,81,0.06)", border: "1px solid rgba(201,169,81,0.15)", borderRadius: 12, padding: "14px 18px" }}>
          <p style={{ color: "#C9A951", fontSize: 13, margin: 0, lineHeight: 1.6 }}>
            <strong>🔒 Privacy note:</strong> Your key lives only in this browser tab's memory. It is sent directly to <code style={{ background: "rgba(255,255,255,0.07)", borderRadius: 4, padding: "1px 5px", fontSize: 12 }}>api.anthropic.com</code> and nowhere else. Close the tab and it's gone.
          </p>
        </div>

        <button
          onClick={() => setStep(1)}
          disabled={!apiKey.trim().startsWith("sk-ant")}
          style={{ marginTop: 20, width: "100%", background: apiKey.trim().startsWith("sk-ant") ? "#C9A951" : "rgba(255,255,255,0.05)", color: apiKey.trim().startsWith("sk-ant") ? "#09090F" : "#3A3A4A", border: "none", borderRadius: 12, padding: "16px", fontSize: 16, fontWeight: 600, cursor: apiKey.trim().startsWith("sk-ant") ? "pointer" : "not-allowed", fontFamily: "inherit", transition: "all 0.2s" }}>
          {apiKey.trim().startsWith("sk-ant") ? "Continue → Build My Brand Kit" : "Enter a valid API key to continue"}
        </button>
      </div>
    </div>
  );

  // ── STEPS 1–5: WIZARD ─────────────────────────────────────
  if (step >= 1 && step <= 5) {
    const isPersonality = step === 3;
    const fieldMap = { 1: "business", 2: "audience", 4: "product", 5: "vibe" };
    const labelMap = {
      business: "What's your business name or niche?",
      audience: "Who is your dream customer?",
      product: "What's your core product or service?",
      vibe: "What's your strongest superpower or vibe?",
    };
    const hintMap = {
      business: "This anchors everything — be specific",
      audience: "The more precise you are, the better your brand kit",
      product: "The thing you're most proud to deliver",
      vibe: "Your unfair advantage — what only you bring",
    };
    const placeholderMap = {
      business: "e.g. Lumina Studio, Eco Skincare Brand, Freelance UX Coach",
      audience: "e.g. Ambitious women in their 30s, Bootstrapped SaaS founders",
      product: "e.g. Brand strategy sessions, Handmade soy candles, Online yoga courses",
      vibe: "e.g. I make the complex feel effortless, I bring warmth to every touchpoint",
    };
    const fk = fieldMap[step];
    const progress = (step / 5) * 100;

    return (
      <div style={{ ...BASE, display: "flex", flexDirection: "column", padding: "2rem" }}>
        <link rel="stylesheet" href={fontsUrl} />
        <style>{`@keyframes fadeUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:translateY(0)}} textarea:focus,input:focus{outline:none;border-color:rgba(201,169,81,0.55)!important;} textarea::placeholder,input::placeholder{color:#3A3A4A;}`}</style>
        <div style={{ maxWidth: 620, margin: "0 auto", width: "100%", flex: 1, display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 32 }}>
            <span style={{ color: "#C9A951", fontSize: 13, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase" }}>◆ Brand Kit</span>
            <span style={{ color: "#3A3A4A", fontSize: 13 }}>{step} / 5</span>
          </div>
          <div style={{ height: 2, background: "rgba(255,255,255,0.06)", borderRadius: 2, marginBottom: 48 }}>
            <div style={{ height: "100%", width: `${progress}%`, background: "#C9A951", borderRadius: 2, transition: "width 0.4s ease" }} />
          </div>

          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", animation: "fadeUp 0.4s ease" }}>
            {!isPersonality ? (
              <>
                <p style={{ color: "#4A4A5A", fontSize: 12, letterSpacing: "0.08em", textTransform: "uppercase", margin: "0 0 10px" }}>Question {step} of 5</p>
                <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: "clamp(1.5rem,4vw,2.1rem)", fontWeight: 400, margin: "0 0 6px", lineHeight: 1.2 }}>{labelMap[fk]}</h2>
                <p style={{ color: "#4A4A5A", fontSize: 14, margin: "0 0 24px" }}>{hintMap[fk]}</p>
                <textarea
                  autoFocus
                  rows={3}
                  value={answers[fk]}
                  onChange={e => setAnswers(a => ({ ...a, [fk]: e.target.value }))}
                  placeholder={placeholderMap[fk]}
                  style={{ width: "100%", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12, padding: "16px", color: "#F0EDE6", fontSize: 16, fontFamily: "inherit", resize: "none", boxSizing: "border-box", lineHeight: 1.6 }}
                />
              </>
            ) : (
              <>
                <p style={{ color: "#4A4A5A", fontSize: 12, letterSpacing: "0.08em", textTransform: "uppercase", margin: "0 0 10px" }}>Question 3 of 5</p>
                <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: "clamp(1.4rem,3.5vw,2rem)", fontWeight: 400, margin: "0 0 6px", lineHeight: 1.2 }}>What's your brand personality?</h2>
                <p style={{ color: "#4A4A5A", fontSize: 14, margin: "0 0 24px" }}>Shapes your palette, fonts, and tone of voice</p>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(175px,1fr))", gap: 10 }}>
                  {BRAND_PERSONALITIES.map(p => (
                    <button key={p.id} onClick={() => setAnswers(a => ({ ...a, personality: p.id }))}
                      style={{ background: answers.personality === p.id ? "rgba(201,169,81,0.1)" : "rgba(255,255,255,0.02)", border: answers.personality === p.id ? "1px solid rgba(201,169,81,0.5)" : "1px solid rgba(255,255,255,0.07)", borderRadius: 10, padding: "14px 16px", cursor: "pointer", textAlign: "left", fontFamily: "inherit", transition: "all 0.15s" }}>
                      <div style={{ fontSize: 18, marginBottom: 6 }}>{p.icon}</div>
                      <div style={{ color: "#F0EDE6", fontSize: 14, fontWeight: 500, marginBottom: 2 }}>{p.label}</div>
                      <div style={{ color: "#4A4A5A", fontSize: 12 }}>{p.desc}</div>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", paddingTop: 28 }}>
            <button onClick={() => setStep(s => s - 1)} style={{ background: "transparent", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 10, padding: "12px 22px", color: "#6060  70", fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}>← Back</button>
            <button
              onClick={() => setStep(s => s + 1)}
              disabled={isPersonality && !answers.personality}
              style={{ background: "#C9A951", color: "#09090F", border: "none", borderRadius: 10, padding: "12px 28px", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", opacity: (isPersonality && !answers.personality) ? 0.35 : 1, transition: "opacity 0.2s" }}>
              {step === 5 ? "Generate My Brand Kit →" : "Continue →"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── STEP 6: LOADING ───────────────────────────────────────
  if (step === 6) return (
    <div style={{ ...BASE, display: "flex", alignItems: "center", justifyContent: "center", padding: "2rem" }}>
      <link rel="stylesheet" href={fontsUrl} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}} @keyframes msgIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}`}</style>
      <div style={{ textAlign: "center", maxWidth: 400 }}>
        <div style={{ width: 56, height: 56, border: "2px solid rgba(201,169,81,0.15)", borderTop: "2px solid #C9A951", borderRadius: "50%", margin: "0 auto 32px", animation: "spin 0.9s linear infinite" }} />
        <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 26, fontWeight: 400, margin: "0 0 10px" }}>Generating your brand...</h2>
        <p key={loadingIdx} style={{ color: "#C9A951", fontSize: 15, margin: "0 0 28px", animation: "msgIn 0.4s ease" }}>{LOADING_STEPS[loadingIdx]}</p>
        <div style={{ display: "flex", gap: 6, justifyContent: "center" }}>
          {LOADING_STEPS.map((_, i) => (
            <div key={i} style={{ width: 6, height: 6, borderRadius: "50%", background: i <= loadingIdx ? "#C9A951" : "rgba(255,255,255,0.08)", transition: "background 0.3s" }} />
          ))}
        </div>
        <p style={{ color: "#3A3A4A", fontSize: 12, marginTop: 24 }}>Calling Claude API · This takes 5–10 seconds</p>
      </div>
    </div>
  );

  // ── STEP 7: RESULT DASHBOARD ──────────────────────────────
  if (step === 7 && brand) {
    const accent = brand.palette?.[1]?.hex || "#C9A951";
    const headingFont = brand.fonts?.heading || "Playfair Display";
    const bodyFont = brand.fonts?.body || "DM Sans";

    return (
      <div style={{ ...BASE, fontFamily: `'${bodyFont}', 'DM Sans', sans-serif` }}>
        <link rel="stylesheet" href={`https://fonts.googleapis.com/css2?family=${encodeURIComponent(headingFont)}:wght@400;700&family=${encodeURIComponent(bodyFont)}:wght@300;400;500&family=Playfair+Display:ital,wght@0,400;0,700;1,400&family=DM+Sans:wght@300;400;500;600&display=swap`} />
        <style>{`
          @keyframes fadeUp{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:translateY(0)}}
          @keyframes fadeIn{from{opacity:0}to{opacity:1}}
          .swatch-wrap:hover{transform:scale(1.04)!important;cursor:pointer;}
          .swatch-wrap:hover .swatch-reveal{opacity:1!important;}
          .cap-tab:hover{border-color:rgba(201,169,81,0.3)!important;color:#C9A951!important;}
          .copy-pill:hover{opacity:1!important;border-color:rgba(255,255,255,0.2)!important;}
        `}</style>

        {/* Sticky header */}
        <div style={{ position: "sticky", top: 0, zIndex: 10, background: "rgba(9,9,15,0.85)", backdropFilter: "blur(12px)", borderBottom: "1px solid rgba(255,255,255,0.06)", padding: "14px 24px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ color: "#C9A951", fontSize: 13, fontWeight: 600, letterSpacing: "0.06em" }}>◆ {answers.business || "Your Brand"} · Brand Kit</span>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => { setBrand(null); setStep(1); }} style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.09)", borderRadius: 8, padding: "7px 14px", color: "#7070  80", fontSize: 12, cursor: "pointer", fontFamily: "inherit" }}>Edit Inputs</button>
            <button onClick={() => { setBrand(null); setStep(6); }} style={{ background: "#C9A951", border: "none", borderRadius: 8, padding: "7px 14px", color: "#09090F", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>↺ Regenerate</button>
          </div>
        </div>

        <div style={{ maxWidth: 860, margin: "0 auto", padding: "48px 24px 80px" }}>

          {/* Hero */}
          <div style={{ textAlign: "center", marginBottom: 64, animation: "fadeUp 0.6s ease" }}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: `rgba(${hexToRgb(accent)},0.1)`, border: `1px solid rgba(${hexToRgb(accent)},0.3)`, borderRadius: 100, padding: "5px 16px", color: accent, fontSize: 12, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 22 }}>
              {BRAND_PERSONALITIES.find(p => p.id === answers.personality)?.icon || "◆"} {answers.personality || "bold"}
            </div>
            <h1 style={{ fontFamily: `'${headingFont}', serif`, fontSize: "clamp(2.6rem,8vw,5rem)", fontWeight: 700, margin: "0 0 16px", lineHeight: 1.0, letterSpacing: "-0.02em" }}>
              {answers.business || "Your Brand"}
            </h1>
            <p style={{ fontFamily: `'${bodyFont}', sans-serif`, color: accent, fontSize: "clamp(1rem,2.5vw,1.3rem)", fontStyle: "italic", fontWeight: 300, margin: "0 0 10px" }}>
              "{brand.tagline}"
            </p>
            <button onClick={() => copy(brand.tagline, "tagline")} className="copy-pill"
              style={{ background: "transparent", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 100, padding: "5px 14px", color: copied === "tagline" ? "#4ECDC4" : "#4A4A5A", fontSize: 12, cursor: "pointer", fontFamily: "inherit", opacity: 0.8, transition: "all 0.15s" }}>
              {copied === "tagline" ? "✓ Copied" : "Copy tagline"}
            </button>
          </div>

          {/* Color Palette */}
          <section style={{ marginBottom: 52, animation: "fadeUp 0.6s ease 0.1s both" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18 }}>
              <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 21, fontWeight: 400, margin: 0 }}>Color Palette</h2>
              <span style={{ color: "#3A3A4A", fontSize: 12 }}>Click a swatch to copy hex</span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12, marginBottom: 12 }}>
              {brand.palette.map((c, i) => (
                <div key={i} className="swatch-wrap" onClick={() => copy(c.hex, `col${i}`)}
                  style={{ borderRadius: 14, overflow: "hidden", position: "relative", aspectRatio: "1", background: c.hex, transition: "transform 0.18s" }}>
                  <div className="swatch-reveal" style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", opacity: 0, transition: "opacity 0.18s" }}>
                    <span style={{ color: "#fff", fontSize: 15, fontWeight: 600 }}>{copied === `col${i}` ? "Copied!" : c.hex}</span>
                    <span style={{ color: "rgba(255,255,255,0.65)", fontSize: 11, marginTop: 4 }}>{c.name}</span>
                  </div>
                  <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: "8px 10px" }}>
                    <div style={{ color: isLight(c.hex) ? "rgba(0,0,0,0.6)" : "rgba(255,255,255,0.85)", fontSize: 11, fontWeight: 500 }}>{c.role}</div>
                  </div>
                </div>
              ))}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12 }}>
              {brand.palette.map((c, i) => (
                <div key={i} style={{ textAlign: "center" }}>
                  <div style={{ color: "#D0CCC4", fontSize: 13, fontWeight: 500 }}>{c.name}</div>
                  <div style={{ color: "#4A4A5A", fontSize: 12 }}>{c.hex}</div>
                </div>
              ))}
            </div>
          </section>

          {/* Typography */}
          <section style={{ marginBottom: 52, animation: "fadeUp 0.6s ease 0.2s both" }}>
            <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 21, fontWeight: 400, margin: "0 0 18px" }}>Typography</h2>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              {[
                { label: "Heading Font", font: headingFont, role: "Headlines & display", sampleWeight: 700 },
                { label: "Body Font", font: bodyFont, role: "Body copy & UI text", sampleWeight: 400 },
              ].map(({ label, font, role, sampleWeight }) => (
                <div key={label} style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 16, padding: "26px 22px" }}>
                  <p style={{ color: "#4A4A5A", fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", margin: "0 0 10px" }}>{label}</p>
                  <p style={{ fontFamily: `'${font}', serif`, fontSize: 38, fontWeight: sampleWeight, margin: "0 0 6px", lineHeight: 1, color: "#F0EDE6" }}>Aa</p>
                  <p style={{ fontFamily: `'${font}', serif`, color: "#F0EDE6", fontSize: 15, margin: "0 0 4px", fontWeight: 500 }}>{font}</p>
                  <p style={{ color: "#4A4A5A", fontSize: 12 }}>{role}</p>
                </div>
              ))}
            </div>
            {brand.fonts.pairing_note && (
              <div style={{ marginTop: 12, background: `rgba(${hexToRgb(accent)},0.05)`, border: `1px solid rgba(${hexToRgb(accent)},0.12)`, borderRadius: 10, padding: "12px 16px", display: "flex", gap: 10, alignItems: "flex-start" }}>
                <span style={{ color: accent, fontSize: 14, marginTop: 1 }}>◆</span>
                <span style={{ color: "#8080  90", fontSize: 13, lineHeight: 1.5 }}>{brand.fonts.pairing_note}</span>
              </div>
            )}
          </section>

          {/* Manifesto */}
          <section style={{ marginBottom: 52, animation: "fadeUp 0.6s ease 0.3s both" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18 }}>
              <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 21, fontWeight: 400, margin: 0 }}>Brand Manifesto</h2>
              <button onClick={() => copy(brand.manifesto, "manifesto")} className="copy-pill"
                style={{ background: "transparent", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "6px 14px", color: copied === "manifesto" ? "#4ECDC4" : "#6060  70", fontSize: 12, cursor: "pointer", fontFamily: "inherit", opacity: 0.8, transition: "all 0.15s" }}>
                {copied === "manifesto" ? "✓ Copied" : "Copy text"}
              </button>
            </div>
            <div style={{ background: `linear-gradient(135deg, rgba(${hexToRgb(brand.palette?.[0]?.hex || "#1a1a2e")},0.25), rgba(9,9,15,0.85))`, border: `1px solid rgba(${hexToRgb(accent)},0.14)`, borderRadius: 20, padding: "32px 36px" }}>
              <p style={{ fontFamily: `'${bodyFont}', sans-serif`, fontSize: 17, lineHeight: 1.85, color: "#C8C4BC", margin: 0, fontWeight: 300 }}>{brand.manifesto}</p>
            </div>
          </section>

          {/* Social Captions */}
          <section style={{ animation: "fadeUp 0.6s ease 0.4s both" }}>
            <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 21, fontWeight: 400, margin: "0 0 18px" }}>Social Media Copy</h2>
            <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
              {brand.captions.map((c, i) => (
                <button key={i} className="cap-tab" onClick={() => setActiveCaption(i)}
                  style={{ background: activeCaption === i ? `rgba(${hexToRgb(accent)},0.1)` : "transparent", border: activeCaption === i ? `1px solid rgba(${hexToRgb(accent)},0.45)` : "1px solid rgba(255,255,255,0.1)", borderRadius: 100, padding: "6px 18px", color: activeCaption === i ? accent : "#5A5A6A", fontSize: 13, cursor: "pointer", fontFamily: "inherit", transition: "all 0.15s" }}>
                  {c.platform}
                </button>
              ))}
            </div>
            {brand.captions.map((cap, i) => (
              <div key={i} style={{ display: i === activeCaption ? "block" : "none", background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 16, padding: "28px 28px 24px", animation: "fadeIn 0.3s ease" }}>
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 18, gap: 12 }}>
                  <span style={{ background: `rgba(${hexToRgb(accent)},0.1)`, borderRadius: 8, padding: "5px 12px", color: accent, fontSize: 12, fontWeight: 600 }}>{cap.platform}</span>
                  <button onClick={() => copy(`${cap.hook}\n\n${cap.body}`, `cap${i}`)} className="copy-pill"
                    style={{ background: "transparent", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "5px 14px", color: copied === `cap${i}` ? "#4ECDC4" : "#5A5A6A", fontSize: 12, cursor: "pointer", fontFamily: "inherit", opacity: 0.8, transition: "all 0.15s", whiteSpace: "nowrap" }}>
                    {copied === `cap${i}` ? "✓ Copied" : "Copy"}
                  </button>
                </div>
                <p style={{ fontFamily: `'${headingFont}', serif`, fontSize: 21, fontWeight: 600, color: "#F0EDE6", margin: "0 0 12px", lineHeight: 1.3 }}>"{cap.hook}"</p>
                <p style={{ fontFamily: `'${bodyFont}', sans-serif`, color: "#7070  80", fontSize: 14, lineHeight: 1.75, margin: 0, fontWeight: 300 }}>{cap.body}</p>
              </div>
            ))}
          </section>

          {/* Footer CTA */}
          <div style={{ marginTop: 64, textAlign: "center", padding: "40px 32px", background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 20 }}>
            <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: 24, fontWeight: 400, margin: "0 0 8px" }}>Ready to launch this brand?</h3>
            <p style={{ color: "#4A4A5A", fontSize: 14, margin: "0 0 24px" }}>Use these assets directly in Canva or hand them off to a designer as a brief.</p>
            <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
              <button onClick={() => { setBrand(null); setStep(1); }} style={{ background: "#C9A951", color: "#09090F", border: "none", borderRadius: 10, padding: "12px 26px", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>Try Different Inputs</button>
              <button onClick={() => { setBrand(null); setStep(6); }} style={{ background: "transparent", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 10, padding: "12px 26px", fontSize: 14, color: "#7070  80", cursor: "pointer", fontFamily: "inherit" }}>Regenerate Same Inputs</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── STEP 8: ERROR ─────────────────────────────────────────
  if (step === 8) return (
    <div style={{ ...BASE, display: "flex", alignItems: "center", justifyContent: "center", padding: "2rem" }}>
      <link rel="stylesheet" href={fontsUrl} />
      <div style={{ maxWidth: 480, width: "100%", textAlign: "center" }}>
        <div style={{ fontSize: 40, marginBottom: 20 }}>⚠</div>
        <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 26, fontWeight: 400, margin: "0 0 12px", color: "#F0EDE6" }}>Something went wrong</h2>
        <div style={{ background: "rgba(233,69,96,0.08)", border: "1px solid rgba(233,69,96,0.2)", borderRadius: 12, padding: "16px 20px", marginBottom: 24 }}>
          <p style={{ color: "#E94560", fontSize: 14, margin: 0, lineHeight: 1.6, fontFamily: "monospace" }}>{error}</p>
        </div>
        <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 12, padding: "16px 20px", marginBottom: 24, textAlign: "left" }}>
          <p style={{ color: "#8080  90", fontSize: 13, margin: "0 0 8px", fontWeight: 500 }}>Common fixes:</p>
          <ul style={{ color: "#5A5A6A", fontSize: 13, lineHeight: 1.8, margin: 0, paddingLeft: 20 }}>
            <li>Check your API key starts with <code style={{ color: "#C9A951", fontSize: 12 }}>sk-ant-</code></li>
            <li>Make sure you have credits at <span style={{ color: "#C9A951" }}>console.anthropic.com</span></li>
            <li>Try regenerating — occasional timeouts are normal</li>
          </ul>
        </div>
        <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
          <button onClick={() => { setError(""); setStep(6); }} style={{ background: "#C9A951", color: "#09090F", border: "none", borderRadius: 10, padding: "12px 24px", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>Try Again</button>
          <button onClick={() => { setError(""); setStep(0); }} style={{ background: "transparent", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 10, padding: "12px 24px", fontSize: 14, color: "#6060  70", cursor: "pointer", fontFamily: "inherit" }}>Change API Key</button>
        </div>
      </div>
    </div>
  );

  return null;
}
