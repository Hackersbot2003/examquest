import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';

// ─── AI Explanation Engine — tries multiple APIs ──────────────────────
const AI_APIS = [
  {
    name: 'Groq',
    fn: async (question, correct, subject, topic) => {
      const GROQ_KEY = process.env.REACT_APP_GROQ_API_KEY;
      if (!GROQ_KEY) throw new Error('No Groq key');
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${GROQ_KEY}` },
        body: JSON.stringify({
          model: 'llama-3.1-8b-instant',
          max_tokens: 800,
          messages: [{ role: 'user', content: buildPrompt(question, correct, subject, topic) }]
        })
      });
      if (!res.ok) throw new Error(`Groq ${res.status}`);
      const d = await res.json();
      return d.choices[0].message.content;
    }
  },
  {
    name: 'Gemini',
    fn: async (question, correct, subject, topic) => {
      const GEMINI_KEY = process.env.REACT_APP_GEMINI_API_KEY;
      if (!GEMINI_KEY) throw new Error('No Gemini key');
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: buildPrompt(question, correct, subject, topic) }] }] })
      });
      if (!res.ok) throw new Error(`Gemini ${res.status}`);
      const d = await res.json();
      return d.candidates[0].content.parts[0].text;
    }
  },
  {
    name: 'OpenAI',
    fn: async (question, correct, subject, topic) => {
      const OAI_KEY = process.env.REACT_APP_OPENAI_API_KEY;
      if (!OAI_KEY) throw new Error('No OpenAI key');
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${OAI_KEY}` },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          max_tokens: 800,
          messages: [{ role: 'user', content: buildPrompt(question, correct, subject, topic) }]
        })
      });
      if (!res.ok) throw new Error(`OpenAI ${res.status}`);
      const d = await res.json();
      return d.choices[0].message.content;
    }
  }
];

function buildPrompt(question, correct, subject, topic) {
  return `You are a GATE CSE expert tutor. Explain this question thoroughly.

Subject: ${subject}
Topic: ${topic}
Question: ${question}
Correct Answer: ${correct}

Please provide:
1. **Why this answer is correct** — clear step-by-step reasoning
2. **Core concept** — the theory/formula/principle behind this question
3. **Key points to remember** — 2-3 bullet points for exam
4. **Common mistake** — what students often get wrong

Keep it concise but complete. Use simple formatting with **bold** for key terms.`;
}

async function fetchAIExplanation(question, correct, subject, topic) {
  for (const api of AI_APIS) {
    try {
      const result = await api.fn(question, correct, subject, topic);
      return { text: result, source: api.name };
    } catch (err) {
      console.warn(`${api.name} failed:`, err.message);
    }
  }
  throw new Error('All AI APIs failed. Add API keys in .env file.');
}

// ─── Markdown-lite renderer ───────────────────────────────────────────
function RenderMD({ text }) {
  if (!text) return null;
  const lines = text.split('\n');
  return (
    <div style={{ lineHeight: 1.8, fontSize: '14px', color: 'var(--text)' }}>
      {lines.map((line, i) => {
        if (!line.trim()) return <div key={i} style={{ height: '8px' }} />;
        // Bold rendering
        const rendered = line.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
        if (line.startsWith('### ')) return <h3 key={i} style={{ fontSize: '15px', fontWeight: 700, color: 'var(--accent2)', marginTop: '12px', marginBottom: '4px' }} dangerouslySetInnerHTML={{ __html: rendered.slice(4) }} />;
        if (line.startsWith('## ')) return <h2 key={i} style={{ fontSize: '16px', fontWeight: 700, color: 'var(--accent2)', marginTop: '14px', marginBottom: '6px' }} dangerouslySetInnerHTML={{ __html: rendered.slice(3) }} />;
        if (line.startsWith('# ')) return <h1 key={i} style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text)', marginBottom: '8px' }} dangerouslySetInnerHTML={{ __html: rendered.slice(2) }} />;
        if (/^\d+\.\s/.test(line)) return <div key={i} style={{ paddingLeft: '20px', marginBottom: '4px' }} dangerouslySetInnerHTML={{ __html: '• ' + rendered.replace(/^\d+\.\s/, '') }} />;
        if (line.startsWith('- ') || line.startsWith('• ')) return <div key={i} style={{ paddingLeft: '20px', marginBottom: '4px', color: 'var(--text2)' }} dangerouslySetInnerHTML={{ __html: '• ' + rendered.slice(2) }} />;
        return <p key={i} style={{ marginBottom: '4px' }} dangerouslySetInnerHTML={{ __html: rendered }} />;
      })}
    </div>
  );
}

export default function ReviewPage() {
  const { type, id } = useParams();
  const navigate = useNavigate();
  const [subject, topic] = type === 'topicwise' ? id.split('__').map(decodeURIComponent) : [null, null];
  const year = type === 'fullmock' ? parseInt(id) : null;
  const examId = type === 'fullmock' ? `fullmock-${year}` : `topicwise-${id}`;

  const [attempt, setAttempt] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [current, setCurrent] = useState(0);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [retesting, setRetesting] = useState(false);
  const [showNote, setShowNote] = useState(false);
  const [notes, setNotes] = useState({});

  // AI explanation state per question
  const [aiMap, setAiMap] = useState({});   // qid → { text, source, loading, error }
  const autoFetchedRef = useRef(new Set());

  useEffect(() => {
    const fetch = async () => {
      try {
        setLoading(true);
        const res = await axios.get(`/api/attempts/review/${examId}`);
        const att = res.data;
        setAttempt(att);

        const notesMap = {};
        att.questions.forEach(qa => {
          const qid = (qa.questionId._id || qa.questionId).toString();
          notesMap[qid] = qa.note || '';
        });
        setNotes(notesMap);

        const qs = att.questions.map(qa => ({
          ...qa.questionId,
          _id: qa.questionId._id || qa.questionId,
          userAnswer: qa.answer,
          isCorrect: qa.isCorrect,
          marksAwarded: qa.marksAwarded,
          timeSpent: qa.timeSpent,
          note: qa.note
        }));
        setQuestions(qs);

        // Start from last attempted question
        const lastAttemptedIdx = [...qs].reverse().findIndex(q => q.userAnswer !== null);
        const startFrom = lastAttemptedIdx >= 0 ? qs.length - 1 - lastAttemptedIdx : 0;
        setCurrent(startFrom);
      } catch (err) {
        if (err.response?.status === 404) {
          toast.error('No submitted attempt found. Take the exam first.');
          navigate('/exams');
        } else {
          toast.error('Failed to load review');
        }
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, [examId]);

  // Auto-fetch AI explanation when question changes
  useEffect(() => {
    if (!questions.length) return;
    const q = visibleQuestions[current];
    if (!q) return;
    const qid = q._id?.toString();
    if (!qid || autoFetchedRef.current.has(qid) || aiMap[qid]) return;
    autoFetchedRef.current.add(qid);
    fetchExplanation(q);
  }, [current, questions]);

  const fetchExplanation = async (q) => {
    const qid = q._id?.toString();
    if (!qid) return;
    setAiMap(prev => ({ ...prev, [qid]: { loading: true, text: null, source: null, error: null } }));
    try {
      const { text, source } = await fetchAIExplanation(q.question, q.correct, q.subject, q.topic);
      setAiMap(prev => ({ ...prev, [qid]: { loading: false, text, source, error: null } }));
    } catch (err) {
      setAiMap(prev => ({ ...prev, [qid]: { loading: false, text: null, source: null, error: err.message } }));
    }
  };

  const handleRetest = async () => {
    if (!window.confirm('Start a new attempt? Answers and timer reset. Notes preserved.')) return;
    try {
      setRetesting(true);
      await axios.post('/api/attempts/retest', { examId, examType: type, subject, topic, year });
      toast.success('New attempt started!');
      navigate(`/exam/${type}/${id}`);
    } catch {
      toast.error('Failed to start retest');
      setRetesting(false);
    }
  };

  const saveNote = async (qid, note) => {
    setNotes(prev => ({ ...prev, [qid]: note }));
    if (!attempt) return;
    axios.patch(`/api/attempts/${attempt._id}/note/${qid}`, { note }).catch(() => {});
  };

  const fmt = (s) => {
    if (!s) return '0:00';
    const m = Math.floor(s / 60), sec = s % 60;
    return `${m}:${String(sec).padStart(2, '0')}`;
  };

  const filteredIndices = questions.reduce((acc, q, i) => {
    if (filter === 'all') acc.push(i);
    else if (filter === 'correct' && q.isCorrect === true) acc.push(i);
    else if (filter === 'wrong' && q.isCorrect === false) acc.push(i);
    else if (filter === 'unattempted' && (q.userAnswer === null || q.userAnswer === '')) acc.push(i);
    return acc;
  }, []);

  const visibleQuestions = filteredIndices.map(i => ({ ...questions[i], originalIndex: i }));
  const currentQ = visibleQuestions[current];

  if (loading) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div className="spinner" />
    </div>
  );

  if (!attempt || !questions.length) return (
    <div className="page"><p style={{ color: 'var(--text2)' }}>No data. <Link to="/exams" style={{ color: 'var(--accent2)' }}>Back to exams</Link></p></div>
  );

  const correct = questions.filter(q => q.isCorrect === true).length;
  const wrong = questions.filter(q => q.isCorrect === false).length;
  const unattempted = questions.filter(q => q.userAnswer === null || q.userAnswer === '').length;
  const maxMarks = questions.reduce((s, q) => s + (q.marks || 1), 0);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <header style={{
        background: 'var(--bg2)', borderBottom: '1px solid var(--border)',
        padding: '0 24px', height: '56px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        position: 'sticky', top: 0, zIndex: 100
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <Link to="/exams" style={{ color: 'var(--text2)', fontSize: '13px' }}>← Back</Link>
          <span style={{ fontFamily: 'var(--mono)', fontWeight: 700, color: 'var(--accent2)' }}>REVIEW</span>
          <span style={{ fontSize: '13px', color: 'var(--text2)' }}>{type === 'fullmock' ? `GATE ${year}` : `${subject} › ${topic}`}</span>
          <span className="badge badge-blue">Attempt #{attempt.attemptNumber}</span>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button className="btn btn-ghost btn-sm" onClick={handleRetest} disabled={retesting}>{retesting ? '...' : '🔁 Retest'}</button>
          <Link to={`/exam/${type}/${id}`} className="btn btn-primary btn-sm">New Exam</Link>
        </div>
      </header>

      {/* Score Bar */}
      <div style={{ background: 'var(--bg2)', borderBottom: '1px solid var(--border)', padding: '16px 24px' }}>
        <div style={{ maxWidth: '1100px', margin: '0 auto', display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: '11px', fontFamily: 'var(--mono)', color: 'var(--text3)' }}>SCORE</div>
            <div style={{ fontFamily: 'var(--mono)', fontWeight: 700, fontSize: '26px', color: 'var(--accent2)' }}>
              {attempt.totalMarks} <span style={{ fontSize: '14px', color: 'var(--text3)' }}>/ {maxMarks}</span>
            </div>
          </div>
          {[
            { label: 'Total', value: questions.length, color: 'var(--accent2)', bg: 'var(--accent-glow)' },
            { label: 'Correct', value: correct, color: 'var(--green)', bg: 'var(--green-bg)' },
            { label: 'Wrong', value: wrong, color: 'var(--red)', bg: 'var(--red-bg)' },
            { label: 'Skipped', value: unattempted, color: 'var(--text2)', bg: 'var(--bg3)' },
            { label: 'Time', value: fmt(attempt.totalTime), color: 'var(--yellow)', bg: 'var(--yellow-bg)' },
            { label: 'Accuracy', value: attempt.totalAttempted > 0 ? `${Math.round((correct / attempt.totalAttempted) * 100)}%` : '0%', color: 'var(--purple)', bg: 'var(--purple-bg)' }
          ].map(s => (
            <div key={s.label} style={{ padding: '8px 14px', borderRadius: '8px', background: s.bg, border: `1px solid ${s.color}22` }}>
              <div style={{ fontSize: '10px', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>{s.label}</div>
              <div style={{ fontFamily: 'var(--mono)', fontWeight: 700, fontSize: '16px', color: s.color }}>{s.value}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Main */}
        <main style={{ flex: 1, padding: '24px', overflowY: 'auto' }}>
          <div style={{ maxWidth: '760px', margin: '0 auto' }}>
            {/* Filters */}
            <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', flexWrap: 'wrap' }}>
              {[
                { key: 'all', label: `All (${questions.length})` },
                { key: 'correct', label: `✓ Correct (${correct})` },
                { key: 'wrong', label: `✗ Wrong (${wrong})` },
                { key: 'unattempted', label: `— Skipped (${unattempted})` }
              ].map(f => (
                <button key={f.key} onClick={() => { setFilter(f.key); setCurrent(0); }} style={{
                  padding: '6px 14px', borderRadius: '20px', fontSize: '13px', fontWeight: 500, cursor: 'pointer',
                  background: filter === f.key ? 'var(--accent)' : 'var(--bg3)',
                  color: filter === f.key ? '#fff' : 'var(--text2)',
                  border: `1px solid ${filter === f.key ? 'var(--accent)' : 'var(--border)'}`,
                  transition: 'all 0.15s'
                }}>{f.label}</button>
              ))}
            </div>

            {visibleQuestions.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '60px', color: 'var(--text3)' }}>No questions in this filter.</div>
            ) : currentQ && (
              <div className="fade-in" key={currentQ._id + filter + current}>
                {/* Status */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px', flexWrap: 'wrap' }}>
                  <span style={{ fontFamily: 'var(--mono)', fontSize: '13px', color: 'var(--text3)' }}>Q.{currentQ.originalIndex + 1}</span>
                  {currentQ.userAnswer === null || currentQ.userAnswer === '' ? (
                    <span className="badge" style={{ background: 'var(--bg3)', color: 'var(--text2)', border: '1px solid var(--border)' }}>Not Attempted</span>
                  ) : currentQ.isCorrect ? (
                    <span className="badge badge-green">✓ Correct +{currentQ.marksAwarded}</span>
                  ) : (
                    <span className="badge badge-red">✗ Wrong {currentQ.marksAwarded}</span>
                  )}
                  <span className={`badge ${currentQ.type === 'MCQ' ? 'badge-blue' : 'badge-yellow'}`}>{currentQ.type}</span>
                  <span className="badge badge-purple">{currentQ.marks}M</span>
                  {currentQ.timeSpent > 0 && <span style={{ fontSize: '12px', fontFamily: 'var(--mono)', color: 'var(--text3)', marginLeft: 'auto' }}>⏱ {fmt(currentQ.timeSpent)}</span>}
                </div>

                {/* Question */}
                <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', padding: '24px', marginBottom: currentQ.image ? '0' : '18px', fontSize: '15px', lineHeight: 1.8 }}>
                  {currentQ.question}
                </div>

                {/* Image */}
                {currentQ.image && (
                  <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderTop: 'none', borderRadius: '0 0 var(--radius-lg) var(--radius-lg)', padding: '12px 24px 20px', marginBottom: '18px', textAlign: 'center' }}>
                    <img src={currentQ.image} alt="Question diagram" style={{ maxWidth: '100%', maxHeight: '300px', borderRadius: '8px', objectFit: 'contain', background: '#fff', padding: '6px' }} onError={e => { e.target.style.display = 'none'; }} />
                  </div>
                )}

                {/* MCQ options with coloring */}
                {currentQ.type === 'MCQ' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '18px' }}>
                    {currentQ.options?.map((opt, i) => {
                      const letter = ['A', 'B', 'C', 'D'][i];
                      const isCorrectAns = letter === currentQ.correct?.toString().toUpperCase();
                      const isUserAns = letter === currentQ.userAnswer?.toString().toUpperCase();
                      let bg = 'var(--bg2)', border = 'var(--border)', color = 'var(--text)';
                      if (isCorrectAns) { bg = 'var(--green-bg)'; border = 'rgba(34,197,94,0.4)'; color = 'var(--green)'; }
                      if (isUserAns && !isCorrectAns) { bg = 'var(--red-bg)'; border = 'rgba(239,68,68,0.4)'; color = 'var(--red)'; }
                      return (
                        <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: '14px', padding: '14px 18px', borderRadius: 'var(--radius)', background: bg, border: `1px solid ${border}`, color, fontSize: '14px', lineHeight: 1.6 }}>
                          <span style={{ minWidth: '26px', height: '26px', borderRadius: '50%', background: isCorrectAns ? 'var(--green)' : isUserAns ? 'var(--red)' : 'var(--bg3)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--mono)', fontSize: '12px', fontWeight: 700, color: (isCorrectAns || isUserAns) ? '#fff' : 'var(--text2)', flexShrink: 0 }}>
                            {letter}
                          </span>
                          <span style={{ flex: 1 }}>{opt.replace(/^[A-D]\.\s*/, '')}</span>
                          {isCorrectAns && <span style={{ fontSize: '12px', fontWeight: 700, whiteSpace: 'nowrap' }}>✓ Correct</span>}
                          {isUserAns && !isCorrectAns && <span style={{ fontSize: '12px', fontWeight: 700, whiteSpace: 'nowrap' }}>✗ Your answer</span>}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* NAT */}
                {currentQ.type === 'NAT' && (
                  <div style={{ display: 'flex', gap: '14px', marginBottom: '18px', flexWrap: 'wrap' }}>
                    <div style={{ padding: '14px 20px', borderRadius: 'var(--radius)', background: 'var(--green-bg)', border: '1px solid rgba(34,197,94,0.3)', color: 'var(--green)' }}>
                      <div style={{ fontSize: '11px', marginBottom: '4px', opacity: 0.7 }}>CORRECT ANSWER</div>
                      <div style={{ fontFamily: 'var(--mono)', fontWeight: 700, fontSize: '20px' }}>{currentQ.correct}</div>
                    </div>
                    {currentQ.userAnswer && (
                      <div style={{ padding: '14px 20px', borderRadius: 'var(--radius)', background: currentQ.isCorrect ? 'var(--green-bg)' : 'var(--red-bg)', border: `1px solid ${currentQ.isCorrect ? 'rgba(34,197,94,0.3)' : 'rgba(239,68,68,0.3)'}`, color: currentQ.isCorrect ? 'var(--green)' : 'var(--red)' }}>
                        <div style={{ fontSize: '11px', marginBottom: '4px', opacity: 0.7 }}>YOUR ANSWER</div>
                        <div style={{ fontFamily: 'var(--mono)', fontWeight: 700, fontSize: '20px' }}>{currentQ.userAnswer}</div>
                      </div>
                    )}
                  </div>
                )}

                {/* Notes */}
                <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '16px', marginBottom: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <span style={{ fontSize: '13px', color: 'var(--yellow)', fontWeight: 600 }}>📝 Your Notes</span>
                    <button className="btn btn-ghost btn-sm" style={{ fontSize: '12px' }} onClick={() => setShowNote(!showNote)}>{showNote ? 'Close' : 'Edit'}</button>
                  </div>
                  {showNote ? (
                    <textarea rows={3} value={notes[currentQ._id?.toString()] || ''} onChange={e => saveNote(currentQ._id?.toString(), e.target.value)}
                      placeholder="Add notes..." style={{ width: '100%', resize: 'vertical', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: '6px', padding: '10px', fontSize: '14px', color: 'var(--text)' }} />
                  ) : (
                    <p style={{ fontSize: '14px', color: notes[currentQ._id?.toString()] ? 'var(--text)' : 'var(--text3)', lineHeight: 1.6 }}>
                      {notes[currentQ._id?.toString()] || 'No notes yet.'}
                    </p>
                  )}
                </div>

                {/* ── AI Explanation Box ── */}
                <AIExplanationBox
                  qid={currentQ._id?.toString()}
                  aiData={aiMap[currentQ._id?.toString()]}
                  onRefetch={() => { autoFetchedRef.current.delete(currentQ._id?.toString()); fetchExplanation(currentQ); }}
                />

                {/* Navigation */}
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '20px' }}>
                  <button className="btn btn-ghost" onClick={() => { setCurrent(c => Math.max(0, c - 1)); setShowNote(false); }} disabled={current === 0}>← Previous</button>
                  <span style={{ fontSize: '13px', color: 'var(--text3)', alignSelf: 'center', fontFamily: 'var(--mono)' }}>{current + 1} / {visibleQuestions.length}</span>
                  <button className="btn btn-primary" onClick={() => { setCurrent(c => Math.min(visibleQuestions.length - 1, c + 1)); setShowNote(false); }} disabled={current === visibleQuestions.length - 1}>Next →</button>
                </div>
              </div>
            )}
          </div>
        </main>

        {/* Sidebar */}
        <aside style={{ width: '210px', background: 'var(--bg2)', borderLeft: '1px solid var(--border)', padding: '18px 14px', overflowY: 'auto', flexShrink: 0 }}>
          <div style={{ fontSize: '12px', fontFamily: 'var(--mono)', color: 'var(--text3)', marginBottom: '10px' }}>
            {filter === 'all' ? 'ALL' : filter.toUpperCase()}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '5px' }}>
            {visibleQuestions.map((q, i) => {
              const isCurrent = i === current;
              const hasAI = !!aiMap[q._id?.toString()]?.text;
              const color = q.isCorrect === true ? 'var(--green)' : q.isCorrect === false ? 'var(--red)' : 'var(--text3)';
              const bg = q.isCorrect === true ? 'var(--green-bg)' : q.isCorrect === false ? 'var(--red-bg)' : 'var(--bg3)';
              const border = q.isCorrect === true ? 'rgba(34,197,94,0.3)' : q.isCorrect === false ? 'rgba(239,68,68,0.3)' : 'var(--border)';
              return (
                <button key={i} onClick={() => { setCurrent(i); setShowNote(false); }} title={hasAI ? 'AI explained' : ''} style={{
                  width: '32px', height: '32px', borderRadius: '6px', fontFamily: 'var(--mono)', fontSize: '11px', fontWeight: 600,
                  background: isCurrent ? 'var(--accent)' : bg, border: `1px solid ${isCurrent ? 'var(--accent)' : border}`,
                  color: isCurrent ? '#fff' : color, cursor: 'pointer', transition: 'all 0.1s', position: 'relative'
                }}>
                  {q.originalIndex + 1}
                  {hasAI && !isCurrent && <span style={{ position: 'absolute', top: 1, right: 1, width: 5, height: 5, borderRadius: '50%', background: 'var(--purple)' }} />}
                </button>
              );
            })}
          </div>
          <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
            {[['var(--green-bg)', 'rgba(34,197,94,0.3)', 'Correct'], ['var(--red-bg)', 'rgba(239,68,68,0.3)', 'Wrong'], ['var(--bg3)', 'var(--border)', 'Skipped']].map(([bg, bd, lbl]) => (
              <div key={lbl} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--text2)' }}>
                <span style={{ width: 10, height: 10, borderRadius: 2, background: bg, border: `1px solid ${bd}`, display: 'inline-block' }} />
                {lbl}
              </div>
            ))}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--text2)' }}>
              <span style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--purple)', display: 'inline-block' }} />
              AI explained
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

// ─── AI Explanation Box Component ────────────────────────────────────
function AIExplanationBox({ qid, aiData, onRefetch }) {
  const loading = aiData?.loading;
  const text = aiData?.text;
  const error = aiData?.error;
  const source = aiData?.source;

  return (
    <div style={{
      background: 'var(--bg2)', border: '1px solid var(--border)',
      borderRadius: 'var(--radius-lg)', overflow: 'hidden', marginBottom: '4px'
    }}>
      {/* Header */}
      <div style={{
        padding: '14px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        borderBottom: (loading || text) ? '1px solid var(--border)' : 'none',
        background: 'var(--bg3)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ fontSize: '16px' }}>🤖</span>
          <span style={{ fontWeight: 600, fontSize: '14px', color: 'var(--purple)' }}>AI Explanation</span>
          {source && !loading && (
            <span className="badge badge-purple" style={{ fontSize: '11px' }}>via {source}</span>
          )}
        </div>
        {!loading && (
          <button onClick={onRefetch} className="btn btn-ghost btn-sm" style={{ fontSize: '12px', color: 'var(--text3)' }}>
            ↻ Refresh
          </button>
        )}
      </div>

      {/* Content */}
      {loading && (
        <div style={{ padding: '20px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div className="spinner" style={{ width: 20, height: 20, borderWidth: 2 }} />
          <span style={{ fontSize: '13px', color: 'var(--text2)', fontStyle: 'italic' }}>Fetching explanation from AI...</span>
        </div>
      )}

      {error && (
        <div style={{ padding: '16px 20px' }}>
          <div style={{ fontSize: '13px', color: 'var(--red)', marginBottom: '10px' }}>⚠ {error}</div>
          <div style={{ fontSize: '12px', color: 'var(--text3)', lineHeight: 1.7 }}>
            Add API keys to <code style={{ background: 'var(--bg4)', padding: '1px 6px', borderRadius: 4, fontFamily: 'var(--mono)' }}>client/.env</code>:
            <br /><code style={{ fontFamily: 'var(--mono)', color: 'var(--text2)', fontSize: '11px' }}>REACT_APP_GROQ_API_KEY=gsk_...</code>
            <br /><code style={{ fontFamily: 'var(--mono)', color: 'var(--text2)', fontSize: '11px' }}>REACT_APP_GEMINI_API_KEY=AIza...</code>
            <br /><code style={{ fontFamily: 'var(--mono)', color: 'var(--text2)', fontSize: '11px' }}>REACT_APP_OPENAI_API_KEY=sk-...</code>
            <br /><span style={{ color: 'var(--text3)', fontSize: '11px' }}>At least one key is needed. Groq is free.</span>
          </div>
        </div>
      )}

      {text && (
        <div style={{ padding: '20px' }}>
          <RenderMD text={text} />
        </div>
      )}
    </div>
  );
}
