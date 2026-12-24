import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../utils/api';
import toast from 'react-hot-toast';
import ImageUploader from '../components/ImageUploader';

// ─── AI Explanation Engine ─────────────────────────────────────────────
const AI_APIS = [
  {
    name: 'Groq',
    fn: async (question, correct, subject, topic) => {
<<<<<<< HEAD
      const KEY = process.env.GROQ_API_KEY;
      if (!KEY) throw new Error('No Groq key');
=======
      const GROQ_KEY = process.env.GROQ_API_KEY;
      if (!GROQ_KEY) throw new Error('No Groq key');
>>>>>>> 64c0debb45f375a08d8129420effa4e2d414568d
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${KEY}` },
        body: JSON.stringify({ model: 'llama-3.1-8b-instant', max_tokens: 800, messages: [{ role: 'user', content: buildPrompt(question, correct, subject, topic) }] })
      });
      if (!res.ok) throw new Error(`Groq ${res.status}`);
      return (await res.json()).choices[0].message.content;
    }
  },
  {
    name: 'Gemini',
    fn: async (question, correct, subject, topic) => {
<<<<<<< HEAD
      const KEY = process.env.GEMINI_API_KEY;
      if (!KEY) throw new Error('No Gemini key');
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${KEY}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
=======
      const GEMINI_KEY = process.env.GEMINI_API_KEY;
      if (!GEMINI_KEY) throw new Error('No Gemini key');
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
>>>>>>> 64c0debb45f375a08d8129420effa4e2d414568d
        body: JSON.stringify({ contents: [{ parts: [{ text: buildPrompt(question, correct, subject, topic) }] }] })
      });
      if (!res.ok) throw new Error(`Gemini ${res.status}`);
      return (await res.json()).candidates[0].content.parts[0].text;
    }
  },
  {
    name: 'OpenAI',
    fn: async (question, correct, subject, topic) => {
<<<<<<< HEAD
      const KEY = process.env.OPENAI_API_KEY;
      if (!KEY) throw new Error('No OpenAI key');
=======
      const OAI_KEY = process.env.OPENAI_API_KEY;
      if (!OAI_KEY) throw new Error('No OpenAI key');
>>>>>>> 64c0debb45f375a08d8129420effa4e2d414568d
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${KEY}` },
        body: JSON.stringify({ model: 'gpt-4o-mini', max_tokens: 800, messages: [{ role: 'user', content: buildPrompt(question, correct, subject, topic) }] })
      });
      if (!res.ok) throw new Error(`OpenAI ${res.status}`);
      return (await res.json()).choices[0].message.content;
    }
  }
];

function buildPrompt(question, correct, subject, topic) {
  return `You are a GATE CSE expert tutor. Subject: ${subject}, Topic: ${topic}.
Question: ${question}
Correct Answer: ${correct}

Provide:
1. **Why this answer is correct** — step-by-step reasoning
2. **Core concept** — the theory/formula behind this
3. **Key points to remember** — 2-3 bullet points
4. **Common mistake** — what students often get wrong

Be concise. Use **bold** for key terms.`;
}

async function fetchAIExplanation(question, correct, subject, topic) {
  for (const api of AI_APIS) {
    try { return { text: await api.fn(question, correct, subject, topic), source: api.name }; }
    catch (err) { console.warn(`${api.name} failed:`, err.message); }
  }
  throw new Error('All AI APIs failed. Add API keys in client/.env');
}

function RenderMD({ text }) {
  if (!text) return null;
  return (
    <div style={{ lineHeight: 1.8, fontSize: '13px', color: 'var(--text)' }}>
      {text.split('\n').map((line, i) => {
        if (!line.trim()) return <div key={i} style={{ height: '6px' }} />;
        const html = line.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
        if (line.startsWith('### ')) return <h3 key={i} style={{ fontSize: '14px', fontWeight: 700, color: 'var(--accent2)', margin: '10px 0 3px' }} dangerouslySetInnerHTML={{ __html: html.slice(4) }} />;
        if (line.startsWith('## ')) return <h2 key={i} style={{ fontSize: '15px', fontWeight: 700, color: 'var(--accent2)', margin: '12px 0 4px' }} dangerouslySetInnerHTML={{ __html: html.slice(3) }} />;
        if (/^\d+\.\s/.test(line)) return <div key={i} style={{ paddingLeft: '18px', marginBottom: '3px' }} dangerouslySetInnerHTML={{ __html: '• ' + html.replace(/^\d+\.\s/, '') }} />;
        if (line.startsWith('- ') || line.startsWith('• ')) return <div key={i} style={{ paddingLeft: '18px', marginBottom: '3px', color: 'var(--text2)' }} dangerouslySetInnerHTML={{ __html: '• ' + html.slice(2) }} />;
        return <p key={i} style={{ marginBottom: '3px' }} dangerouslySetInnerHTML={{ __html: html }} />;
      })}
    </div>
  );
}

export default function ReviewPage() {
  const { type, id } = useParams();
  const navigate = useNavigate();
  const [subject, topic] = type === 'topicwise' ? id.split('__').map(decodeURIComponent) : [null, null];
  const year = type === 'fullmock' ? parseInt(id) : null;
  const examId = type === 'fullmock' ? `fullmock-${year}` : `topicwise-${decodeURIComponent(id)}`;

  const [attempt, setAttempt] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [current, setCurrent] = useState(0);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [retesting, setRetesting] = useState(false);
  const [showNote, setShowNote] = useState(false);
  const [notes, setNotes] = useState({});
  const [questionImages, setQuestionImages] = useState({});
  const [noteImages, setNoteImages] = useState({});
  const [aiMap, setAiMap] = useState({});
  const autoFetchedRef = useRef(new Set());

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const res = await api.get(`/api/attempts/review/${examId}`);
        const att = res.data;
        setAttempt(att);

        const notesMap = {}, qImgs = {}, nImgs = {};
        att.questions.forEach(qa => {
          const qid = (qa.questionId._id || qa.questionId).toString();
          notesMap[qid] = qa.note || '';
          if (qa.questionImage) qImgs[qid] = qa.questionImage;
          if (qa.noteImage) nImgs[qid] = qa.noteImage;
        });
        setNotes(notesMap);
        setQuestionImages(qImgs);
        setNoteImages(nImgs);

        const qs = att.questions.map(qa => ({
          ...qa.questionId,
          _id: qa.questionId._id || qa.questionId,
          userAnswer: qa.answer,
          isCorrect: qa.isCorrect,
          marksAwarded: qa.marksAwarded,
          timeSpent: qa.timeSpent,
        }));
        setQuestions(qs);

        const lastIdx = [...qs].reverse().findIndex(q => q.userAnswer !== null && q.userAnswer !== '');
        setCurrent(lastIdx >= 0 ? qs.length - 1 - lastIdx : 0);
      } catch (err) {
        if (err.response?.status === 404) { toast.error('No submitted attempt found'); navigate('/exams'); }
        else toast.error('Failed to load review');
      } finally { setLoading(false); }
    };
    load();
  }, [examId]);

  // Auto-fetch AI explanation when question changes
  useEffect(() => {
    if (!questions.length) return;
    const q = visibleQuestions[current];
    if (!q) return;
    const qid = q._id?.toString();
    if (!qid || autoFetchedRef.current.has(qid) || aiMap[qid]) return;
    autoFetchedRef.current.add(qid);
    doFetchAI(q);
  }, [current, questions]);

  const doFetchAI = async (q) => {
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
    if (!window.confirm('Start new attempt? Answers + timer reset. Notes and images preserved.')) return;
    try {
      setRetesting(true);
      await api.post('/api/attempts/retest', { examId, examType: type, subject, topic, year });
      toast.success('New attempt started!');
      navigate(`/exam/${type}/${id}`);
    } catch { toast.error('Failed'); setRetesting(false); }
  };

  const saveNote = async (qid, note) => {
    setNotes(prev => ({ ...prev, [qid]: note }));
    if (!attempt) return;
    api.patch(`/api/attempts/${attempt._id}/note/${qid}`, { note }).catch(() => {});
  };

  const saveQuestionImage = async (qid, url) => {
    setQuestionImages(prev => ({ ...prev, [qid]: url }));
    if (!attempt) return;
    api.patch(`/api/attempts/${attempt._id}/question-image/${qid}`, { questionImage: url }).catch(() => {});
  };

  const saveNoteImage = async (qid, url) => {
    setNoteImages(prev => ({ ...prev, [qid]: url }));
    if (!attempt) return;
    api.patch(`/api/attempts/${attempt._id}/note-image/${qid}`, { noteImage: url }).catch(() => {});
  };

  const fmt = (s) => { if (!s) return '0:00'; return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  const filteredIndices = questions.reduce((acc, q, i) => {
    if (filter === 'all') acc.push(i);
    else if (filter === 'correct' && q.isCorrect === true) acc.push(i);
    else if (filter === 'wrong' && q.isCorrect === false) acc.push(i);
    else if (filter === 'unattempted' && (q.userAnswer === null || q.userAnswer === '')) acc.push(i);
    return acc;
  }, []);

  const visibleQuestions = filteredIndices.map(i => ({ ...questions[i], originalIndex: i }));
  const currentQ = visibleQuestions[current];

  if (loading) return <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><div className="spinner" /></div>;
  if (!attempt || !questions.length) return <div className="page"><p style={{ color: 'var(--text2)' }}>No data. <Link to="/exams" style={{ color: 'var(--accent2)' }}>Back</Link></p></div>;

  const correct = questions.filter(q => q.isCorrect === true).length;
  const wrong = questions.filter(q => q.isCorrect === false).length;
  const unattempted = questions.filter(q => !q.userAnswer).length;
  const maxMarks = questions.reduce((s, q) => s + (q.marks || 1), 0);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <header style={{ background: 'var(--bg2)', borderBottom: '1px solid var(--border)', padding: '0 20px', height: '52px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 100 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <Link to="/exams" style={{ color: 'var(--text3)', fontSize: '12px' }}>← Back</Link>
          <span style={{ fontFamily: 'var(--mono)', fontWeight: 700, color: 'var(--accent2)', fontSize: '13px' }}>REVIEW</span>
          <span style={{ fontSize: '12px', color: 'var(--text2)' }}>{type === 'fullmock' ? `GATE ${year}` : `${subject} › ${topic}`}</span>
          <span className="badge badge-blue">#{attempt.attemptNumber}</span>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button className="btn btn-ghost btn-sm" onClick={handleRetest} disabled={retesting}>{retesting ? '...' : '↺ Retest'}</button>
          <Link to={`/exam/${type}/${id}`} className="btn btn-primary btn-sm">New Exam</Link>
        </div>
      </header>

      {/* Score bar */}
      <div style={{ background: 'var(--bg2)', borderBottom: '1px solid var(--border)', padding: '12px 20px' }}>
        <div style={{ maxWidth: '1100px', margin: '0 auto', display: 'flex', gap: '14px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ minWidth: '80px' }}>
            <div style={{ fontSize: '10px', fontFamily: 'var(--mono)', color: 'var(--text3)' }}>SCORE</div>
            <div style={{ fontFamily: 'var(--mono)', fontWeight: 700, fontSize: '22px', color: 'var(--accent2)' }}>{attempt.totalMarks}<span style={{ fontSize: '12px', color: 'var(--text3)' }}>/{maxMarks}</span></div>
          </div>
          {[['Total', questions.length, 'var(--accent2)', 'var(--accent-dim)'],
            ['Correct', correct, 'var(--green)', 'var(--green-bg)'],
            ['Wrong', wrong, 'var(--red)', 'var(--red-bg)'],
            ['Skipped', unattempted, 'var(--text2)', 'var(--bg3)'],
            ['Time', fmt(attempt.totalTime), 'var(--yellow)', 'var(--yellow-bg)'],
            ['Accuracy', attempt.totalAttempted > 0 ? `${Math.round((correct / attempt.totalAttempted) * 100)}%` : '0%', 'var(--purple)', 'var(--purple-bg)']
          ].map(([label, val, color, bg]) => (
            <div key={label} style={{ padding: '6px 12px', borderRadius: 'var(--radius-sm)', background: bg, border: `1px solid ${color}22` }}>
              <div style={{ fontSize: '10px', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>{label}</div>
              <div style={{ fontFamily: 'var(--mono)', fontWeight: 700, fontSize: '15px', color }}>{val}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Main */}
        <main style={{ flex: 1, padding: '24px', overflowY: 'auto' }}>
          <div style={{ maxWidth: '760px', margin: '0 auto' }}>
            {/* Filters */}
            <div style={{ display: 'flex', gap: '6px', marginBottom: '18px', flexWrap: 'wrap' }}>
              {[['all', `All (${questions.length})`], ['correct', `✓ ${correct}`], ['wrong', `✗ ${wrong}`], ['unattempted', `— ${unattempted}`]].map(([key, label]) => (
                <button key={key} onClick={() => { setFilter(key); setCurrent(0); }} style={{
                  padding: '4px 12px', borderRadius: '20px', fontSize: '12px', fontWeight: 500, cursor: 'pointer',
                  background: filter === key ? 'var(--accent)' : 'var(--bg3)',
                  color: filter === key ? '#fff' : 'var(--text2)',
                  border: `1px solid ${filter === key ? 'var(--accent)' : 'var(--border)'}`,
                  transition: 'all var(--transition)'
                }}>{label}</button>
              ))}
            </div>

            {visibleQuestions.length === 0
              ? <div style={{ textAlign: 'center', padding: '60px', color: 'var(--text3)' }}>No questions in this filter.</div>
              : currentQ && (
                <div className="fade-in" key={currentQ._id + filter + current}>
                  {/* Status row */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px', flexWrap: 'wrap' }}>
                    <span style={{ fontFamily: 'var(--mono)', fontSize: '12px', color: 'var(--text3)' }}>Q.{currentQ.originalIndex + 1}</span>
                    {!currentQ.userAnswer
                      ? <span className="badge" style={{ background: 'var(--bg3)', color: 'var(--text2)', border: '1px solid var(--border)' }}>Not Attempted</span>
                      : currentQ.isCorrect
                        ? <span className="badge badge-green">✓ +{currentQ.marksAwarded}</span>
                        : <span className="badge badge-red">✗ {currentQ.marksAwarded}</span>
                    }
                    <span className={`badge ${currentQ.type === 'MCQ' ? 'badge-blue' : 'badge-yellow'}`}>{currentQ.type}</span>
                    <span className="badge badge-purple">{currentQ.marks}M</span>
                    {currentQ.timeSpent > 0 && <span style={{ marginLeft: 'auto', fontSize: '11px', fontFamily: 'var(--mono)', color: 'var(--text3)' }}>⏱ {fmt(currentQ.timeSpent)}</span>}
                  </div>

                  {/* Question text */}
                  <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', padding: '20px', marginBottom: currentQ.image ? '0' : '14px', fontSize: '14px', lineHeight: 1.8 }}>
                    {currentQ.question}
                  </div>

                  {/* Images block */}
                  <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderTop: currentQ.image ? 'none' : undefined, borderRadius: currentQ.image ? '0 0 var(--radius-lg) var(--radius-lg)' : 'var(--radius-lg)', padding: '12px 20px 16px', marginBottom: '14px' }}>
                    {currentQ.image && currentQ.image !== "null" && (
                      <div style={{ marginBottom: '14px' }}>
                        <div style={{ fontSize: '10px', color: 'var(--text3)', marginBottom: '5px', textTransform: 'uppercase' }}>Question Diagram</div>
                        <img src={currentQ.image && currentQ.image !== "null" ? currentQ.image : ""} alt="question" style={{ maxWidth: '100%', maxHeight: '240px', borderRadius: 'var(--radius-sm)', objectFit: 'contain', background: '#fff', padding: '4px' }} onError={e => { e.target.style.display = 'none'; }} />
                      </div>
                    )}
                    <ImageUploader
                      label="Your Reference Image"
                      currentUrl={questionImages[currentQ._id?.toString()] || null}
                      onSave={(url) => saveQuestionImage(currentQ._id?.toString(), url)}
                      onRemove={() => saveQuestionImage(currentQ._id?.toString(), null)}
                    />
                  </div>

                  {/* MCQ options */}
                  {currentQ.type === 'MCQ' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '14px' }}>
                      {(Array.isArray(currentQ.options) ? currentQ.options : []).map((opt, i) => {
                        const letter = ['A', 'B', 'C', 'D'][i];
                        const isCorrectAns = letter === currentQ.correct?.toString().toUpperCase();
                        const isUserAns = letter === currentQ.userAnswer?.toString().toUpperCase();
                        let bg = 'var(--bg2)', border = 'var(--border)', color = 'var(--text)';
                        if (isCorrectAns) { bg = 'var(--green-bg)'; border = 'rgba(63,185,80,0.4)'; color = 'var(--green)'; }
                        if (isUserAns && !isCorrectAns) { bg = 'var(--red-bg)'; border = 'rgba(248,81,73,0.4)'; color = 'var(--red)'; }
                        return (
                          <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', padding: '12px 16px', borderRadius: 'var(--radius)', background: bg, border: `1px solid ${border}`, color, fontSize: '13px', lineHeight: 1.6 }}>
                            <span style={{ minWidth: '24px', height: '24px', borderRadius: '50%', background: isCorrectAns ? 'var(--green)' : isUserAns ? 'var(--red)' : 'var(--bg3)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--mono)', fontSize: '11px', fontWeight: 700, color: (isCorrectAns || isUserAns) ? '#fff' : 'var(--text2)', flexShrink: 0 }}>{letter}</span>
                            <span style={{ flex: 1 }}>{opt.replace(/^[A-D]\.\s*/, '')}</span>
                            {isCorrectAns && <span style={{ fontSize: '11px', fontWeight: 700, whiteSpace: 'nowrap' }}>✓ Correct</span>}
                            {isUserAns && !isCorrectAns && <span style={{ fontSize: '11px', fontWeight: 700, whiteSpace: 'nowrap' }}>✗ Yours</span>}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* NAT */}
                  {currentQ.type === 'NAT' && (
                    <div style={{ display: 'flex', gap: '12px', marginBottom: '14px', flexWrap: 'wrap' }}>
                      <div style={{ padding: '12px 18px', borderRadius: 'var(--radius)', background: 'var(--green-bg)', border: '1px solid rgba(63,185,80,0.3)', color: 'var(--green)' }}>
                        <div style={{ fontSize: '10px', marginBottom: '3px', opacity: 0.7 }}>CORRECT</div>
                        <div style={{ fontFamily: 'var(--mono)', fontWeight: 700, fontSize: '18px' }}>{currentQ.correct}</div>
                      </div>
                      {currentQ.userAnswer && (
                        <div style={{ padding: '12px 18px', borderRadius: 'var(--radius)', background: currentQ.isCorrect ? 'var(--green-bg)' : 'var(--red-bg)', border: `1px solid ${currentQ.isCorrect ? 'rgba(63,185,80,0.3)' : 'rgba(248,81,73,0.3)'}`, color: currentQ.isCorrect ? 'var(--green)' : 'var(--red)' }}>
                          <div style={{ fontSize: '10px', marginBottom: '3px', opacity: 0.7 }}>YOURS</div>
                          <div style={{ fontFamily: 'var(--mono)', fontWeight: 700, fontSize: '18px' }}>{currentQ.userAnswer}</div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Notes + note image */}
                  <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '14px', marginBottom: '14px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                      <span style={{ fontSize: '12px', color: 'var(--yellow)', fontWeight: 600 }}>📝 Notes</span>
                      <button className="btn btn-ghost btn-sm" style={{ fontSize: '11px' }} onClick={() => setShowNote(!showNote)}>{showNote ? 'Close' : 'Edit'}</button>
                    </div>
                    {showNote ? (
                      <>
                        <textarea rows={3} value={notes[currentQ._id?.toString()] || ''} onChange={e => saveNote(currentQ._id?.toString(), e.target.value)}
                          placeholder="Add notes..." style={{ width: '100%', resize: 'vertical', background: 'var(--bg3)', border: '1px solid var(--border2)', borderRadius: 'var(--radius-sm)', padding: '8px 10px', fontSize: '13px', color: 'var(--text)' }} />
                        <div style={{ marginTop: '10px', borderTop: '1px solid var(--border)', paddingTop: '10px' }}>
                          <ImageUploader
                            label="Note Image"
                            currentUrl={noteImages[currentQ._id?.toString()] || null}
                            onSave={(url) => saveNoteImage(currentQ._id?.toString(), url)}
                            onRemove={() => saveNoteImage(currentQ._id?.toString(), null)}
                          />
                        </div>
                      </>
                    ) : (
                      <div>
                        <p style={{ fontSize: '13px', color: notes[currentQ._id?.toString()] ? 'var(--text)' : 'var(--text3)', lineHeight: 1.6 }}>
                          {notes[currentQ._id?.toString()] || 'No notes yet.'}
                        </p>
                        {noteImages[currentQ._id?.toString()] && (
                          <img src={noteImages[currentQ._id?.toString()]} alt="note" style={{ maxHeight: '160px', maxWidth: '100%', borderRadius: 'var(--radius-sm)', marginTop: '8px', objectFit: 'contain', background: '#fff', padding: '4px' }} />
                        )}
                      </div>
                    )}
                  </div>

                  {/* AI Explanation */}
                  <AIBox qid={currentQ._id?.toString()} aiData={aiMap[currentQ._id?.toString()]} onRefetch={() => { autoFetchedRef.current.delete(currentQ._id?.toString()); doFetchAI(currentQ); }} />

                  {/* Navigation */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '18px' }}>
                    <button className="btn btn-ghost btn-sm" onClick={() => { setCurrent(c => Math.max(0, c - 1)); setShowNote(false); }} disabled={current === 0}>← Prev</button>
                    <span style={{ fontSize: '12px', color: 'var(--text3)', alignSelf: 'center', fontFamily: 'var(--mono)' }}>{current + 1}/{visibleQuestions.length}</span>
                    <button className="btn btn-primary btn-sm" onClick={() => { setCurrent(c => Math.min(visibleQuestions.length - 1, c + 1)); setShowNote(false); }} disabled={current === visibleQuestions.length - 1}>Next →</button>
                  </div>
                </div>
              )
            }
          </div>
        </main>

        {/* Sidebar */}
        <aside style={{ width: '200px', background: 'var(--bg2)', borderLeft: '1px solid var(--border)', padding: '16px 12px', overflowY: 'auto', flexShrink: 0 }}>
          <div style={{ fontSize: '11px', fontFamily: 'var(--mono)', color: 'var(--text3)', marginBottom: '10px' }}>{filter === 'all' ? 'ALL' : filter.toUpperCase()}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '4px' }}>
            {visibleQuestions.map((q, i) => {
              const isCurrent = i === current;
              const hasAI = !!aiMap[q._id?.toString()]?.text;
              const bg = q.isCorrect === true ? 'var(--green-bg)' : q.isCorrect === false ? 'var(--red-bg)' : 'var(--bg3)';
              const border = q.isCorrect === true ? 'rgba(63,185,80,0.3)' : q.isCorrect === false ? 'rgba(248,81,73,0.3)' : 'var(--border)';
              const color = q.isCorrect === true ? 'var(--green)' : q.isCorrect === false ? 'var(--red)' : 'var(--text3)';
              return (
                <button key={i} onClick={() => { setCurrent(i); setShowNote(false); }} style={{
                  width: '30px', height: '30px', borderRadius: 'var(--radius-sm)', fontFamily: 'var(--mono)', fontSize: '10px', fontWeight: 600,
                  background: isCurrent ? 'var(--accent)' : bg, border: `1px solid ${isCurrent ? 'var(--accent)' : border}`,
                  color: isCurrent ? '#fff' : color, cursor: 'pointer', transition: 'all 0.1s', position: 'relative'
                }}>
                  {q.originalIndex + 1}
                  {hasAI && !isCurrent && <span style={{ position: 'absolute', top: 1, right: 1, width: 4, height: 4, borderRadius: '50%', background: 'var(--purple)' }} />}
                </button>
              );
            })}
          </div>
          <div style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
            {[['var(--green-bg)', 'rgba(63,185,80,0.3)', 'Correct'], ['var(--red-bg)', 'rgba(248,81,73,0.3)', 'Wrong'], ['var(--bg3)', 'var(--border)', 'Skipped'], ['var(--purple-bg)', 'var(--purple)', 'AI explained']].map(([bg, bd, lbl]) => (
              <div key={lbl} style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11px', color: 'var(--text2)' }}>
                <span style={{ width: 9, height: 9, borderRadius: 2, background: bg, border: `1px solid ${bd}`, display: 'inline-block', flexShrink: 0 }} />{lbl}
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}

function AIBox({ qid, aiData, onRefetch }) {
  const loading = aiData?.loading;
  const text = aiData?.text;
  const error = aiData?.error;
  const source = aiData?.source;
  return (
    <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', overflow: 'hidden', marginBottom: '4px' }}>
      <div style={{ padding: '10px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--bg3)', borderBottom: (loading || text) ? '1px solid var(--border)' : 'none' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '14px' }}>🤖</span>
          <span style={{ fontWeight: 600, fontSize: '13px', color: 'var(--purple)' }}>AI Explanation</span>
          {source && !loading && <span className="badge badge-purple" style={{ fontSize: '10px' }}>via {source}</span>}
        </div>
        {!loading && <button onClick={onRefetch} className="btn btn-ghost btn-sm" style={{ fontSize: '11px' }}>↻ Refresh</button>}
      </div>
      {loading && <div style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '10px' }}><div className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} /><span style={{ fontSize: '12px', color: 'var(--text2)' }}>Fetching explanation...</span></div>}
      {error && <div style={{ padding: '14px 16px', fontSize: '12px', color: 'var(--red)' }}>⚠ {error}</div>}
      {text && <div style={{ padding: '16px' }}><RenderMD text={text} /></div>}
    </div>
  );
}
