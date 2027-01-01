import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useLang } from '../context/LanguageContext';

const STARTERS = {
  en: [
    'What is this month profit?',
    'Total GST this month?',
    'Pending payments?',
    'Low stock alert?',
    'Order summary?',
  ],
  hi: [
    'is month ka kitna profit hua hai?',
    'is mahine ka GST kitna hai?',
    'kitna payment baaki hai?',
    'kapad stock kitna hai?',
    'kitne order pending hain?',
  ],
  gu: [
    'આ મહિને કેટલો નફો થયો?',
    'આ મહિનાનો GST કેટલો છે?',
    'કેટલું પેમેન્ટ બાકી છે?',
    'કાપડ સ્ટોક કેટલો છે?',
    'કેટલા ઓર્ડર બાકી છે?',
  ],
};

const WELCOME = {
  en: 'Hi! Ask me anything about your factory in **English, Hindi, or Gujarati** — I search your live data instantly.',
  hi: 'Namaste! Mujhse **Hindi, English ya Gujarati** mein kuch bhi poochein — jaise *"is month ka kitna profit hua hai?"*',
  gu: 'નમસ્તે! મને **ગુજરાતી, હિન્દી અથવા English** માં કંઈ પણ પૂછો — હું લાઇવ ડેટા શોધીને જવાબ આપીશ!',
};

const renderFormatted = (text = '') =>
  text.split('\n').map((line, i) => {
    const parts = line.split(/(\*\*.*?\*\*)/g).map((seg, j) =>
      seg.startsWith('**') && seg.endsWith('**') ? (
        <strong key={j}>{seg.slice(2, -2)}</strong>
      ) : (
        <span key={j}>{seg}</span>
      )
    );
    return (
      <div key={i} className={line === '' ? 'mb-1' : ''}>
        {parts}
      </div>
    );
  });

export default function AiChatbot() {
  const { lang } = useLang();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [messages, setMessages] = useState([
    { id: 'welcome', role: 'bot', reply: WELCOME[lang] || WELCOME.en, highlights: [] },
  ]);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open, loading]);

  // Update welcome text if user switches language and hasn't chatted yet
  useEffect(() => {
    setMessages((prev) =>
      prev.length === 1 && prev[0].id === 'welcome'
        ? [{ id: 'welcome', role: 'bot', reply: WELCOME[lang] || WELCOME.en, highlights: [] }]
        : prev
    );
  }, [lang]);

  const sendMessage = async (textOverride) => {
    const msg = (textOverride !== undefined ? textOverride : input).trim();
    if (!msg || loading) return;
    setInput('');
    setMessages((prev) => [...prev, { id: Date.now() + 'u', role: 'user', reply: msg }]);
    setLoading(true);
    try {
      const { data } = await api.post('/ai/chat', { message: msg, lang });
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 'b',
          role: 'bot',
          reply: data.reply,
          highlights: data.highlights || [],
          navigateTo: data.navigateTo || null,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: Date.now() + 'e', role: 'bot', reply: 'Sorry, unable to fetch live data right now.', highlights: [] },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleVoice = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Voice input is not supported in this browser. Try Chrome or Edge.');
      return;
    }
    const rec = new SpeechRecognition();
    rec.lang = lang === 'gu' ? 'gu-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN';
    rec.interimResults = false;
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.onresult = (e) => {
      const spoken = e.results?.[0]?.[0]?.transcript || '';
      if (spoken) sendMessage(spoken);
    };
    rec.start();
  };

  const starters = STARTERS[lang] || STARTERS.en;

  return (
    <div className="no-print">
      {/* Floating Chat Trigger Button */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="btn shadow-lg rounded-pill d-flex align-items-center gap-2 px-3 py-2 fw-semibold"
          style={{
            position: 'fixed',
            bottom: 22,
            right: 22,
            zIndex: 1055,
            background: 'linear-gradient(135deg, #3730a3, #11948b)',
            color: '#fff',
            border: 'none',
          }}
          title="Ask Smart ERP AI"
        >
          <i className="bi bi-stars text-warning fs-5" />
          <span className="small">AI Assistant</span>
        </button>
      )}

      {/* Floating Chat Panel */}
      {open && (
        <div
          className="erp-card shadow-lg d-flex flex-column overflow-hidden"
          style={{
            position: 'fixed',
            bottom: 20,
            right: 20,
            width: 'min(390px, calc(100vw - 24px))',
            height: 'min(540px, calc(100vh - 90px))',
            zIndex: 1060,
            borderRadius: 16,
          }}
        >
          {/* Header */}
          <div
            className="px-3 py-2 d-flex justify-content-between align-items-center text-white"
            style={{ background: 'linear-gradient(135deg, #111827, #3730a3)' }}
          >
            <div className="d-flex align-items-center gap-2">
              <div
                className="rounded-circle d-flex align-items-center justify-content-center"
                style={{ width: 34, height: 34, background: 'rgba(212,160,55,0.22)' }}
              >
                <i className="bi bi-stars text-warning" />
              </div>
              <div className="lh-sm">
                <div className="fw-bold small">Smart ERP AI Assistant</div>
                <div style={{ fontSize: '0.68rem', color: '#cbd5e1' }}>Live Data • EN / हिंदी / ગુજ</div>
              </div>
            </div>
            <div className="d-flex gap-1">
              <button
                type="button"
                className="btn btn-sm text-white-50 p-1"
                title="Clear Chat"
                onClick={() => setMessages([{ id: 'welcome', role: 'bot', reply: WELCOME[lang] || WELCOME.en, highlights: [] }])}
              >
                <i className="bi bi-trash3" />
              </button>
              <button type="button" className="btn btn-sm text-white p-1" onClick={() => setOpen(false)}>
                <i className="bi bi-x-lg" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-grow-1 p-3 overflow-auto bg-body-tertiary d-flex flex-column gap-2">
            {messages.map((m) => (
              <div key={m.id} className={`d-flex flex-column ${m.role === 'user' ? 'align-items-end' : 'align-items-start'}`}>
                <div
                  className={`px-3 py-2 rounded-3 small ${
                    m.role === 'user' ? 'text-white' : 'bg-body border text-body'
                  }`}
                  style={{
                    maxWidth: '88%',
                    background: m.role === 'user' ? '#3730a3' : undefined,
                    lineHeight: 1.45,
                  }}
                >
                  {renderFormatted(m.reply)}

                  {/* Highlight KPI pills inside bot answer */}
                  {m.highlights?.length > 0 && (
                    <div className="row g-1 mt-2">
                      {m.highlights.map((h, i) => (
                        <div className="col-6" key={i}>
                          <div className="border rounded px-2 py-1 bg-body-tertiary lh-sm">
                            <div className="text-muted" style={{ fontSize: '0.66rem' }}>{h.label}</div>
                            <div className={`fw-bold text-${h.color || 'primary'}`} style={{ fontSize: '0.78rem' }}>{h.value}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {m.navigateTo && (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-primary py-0 px-2 mt-2"
                      style={{ fontSize: '0.74rem' }}
                      onClick={() => {
                        navigate(m.navigateTo.path);
                        setOpen(false);
                      }}
                    >
                      {m.navigateTo.label} <i className="bi bi-arrow-right ms-1" />
                    </button>
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div className="align-self-start px-3 py-2 rounded-3 bg-body border small text-muted">
                <span className="spinner-border spinner-border-sm me-2" /> Searching live data...
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Quick Starter Chips */}
          <div className="px-2 py-2 border-top d-flex gap-1 overflow-auto bg-body" style={{ whiteSpace: 'nowrap' }}>
            {starters.map((q) => (
              <button
                key={q}
                type="button"
                className="btn btn-sm btn-outline-secondary rounded-pill py-0 px-2"
                style={{ fontSize: '0.72rem' }}
                onClick={() => sendMessage(q)}
              >
                {q}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form
            className="p-2 border-top d-flex gap-1 align-items-center bg-body"
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
          >
            <button
              type="button"
              className={`btn btn-sm rounded-circle ${listening ? 'btn-danger' : 'btn-outline-secondary'}`}
              style={{ width: 34, height: 34, flexShrink: 0 }}
              onClick={handleVoice}
              title="Voice Input (EN / HI / GU)"
            >
              <i className={`bi ${listening ? 'bi-mic-mute-fill' : 'bi-mic-fill'}`} />
            </button>
            <input
              className="form-control form-control-sm"
              placeholder={lang === 'gu' ? 'ગુજરાતી / હિન્દી / English માં પૂછો...' : lang === 'hi' ? 'हिंदी / ગુજરાતી / English में पूछें...' : 'Ask in English, Hindi or Gujarati...'}
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button
              type="submit"
              className="btn btn-sm btn-erp-primary rounded-circle"
              style={{ width: 34, height: 34, flexShrink: 0 }}
              disabled={loading || !input.trim()}
            >
              <i className="bi bi-send-fill" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
