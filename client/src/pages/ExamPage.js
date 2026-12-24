import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../utils/api';
import toast from 'react-hot-toast';
import ImageUploader from '../components/ImageUploader';

const calcDuration = (totalQuestions) => Math.round((totalQuestions / 65) * 3 * 3600);

export default function ExamPage() {
  const { type, id } = useParams();
  const navigate = useNavigate();
  const [subject, topic] = type === 'topicwise' ? id.split('__').map(decodeURIComponent) : [null, null];
  const year = type === 'fullmock' ? parseInt(id) : null;
  // Decode id so examId stored in DB has no %20 encoding
  const examId = type === 'fullmock' ? `fullmock-${year}` : `topicwise-${decodeURIComponent(id)}`;

  const [attempt, setAttempt] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState({});
  const [notes, setNotes] = useState({});
  const [questionImages, setQuestionImages] = useState({});  // user-uploaded per question
  const [noteImages, setNoteImages] = useState({});          // user-uploaded per note
  const [showNote, setShowNote] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [resumed, setResumed] = useState(false);

  const [globalTime, setGlobalTime] = useState(null);
  const [qTime, setQTime] = useState(0);
  const [qTimes, setQTimes] = useState({});

  const globalTimerRef = useRef(null);
  const qTimerRef = useRef(null);
  const saveProgressRef = useRef(null);
  const attemptRef = useRef(null);
  const answersRef = useRef({});
  const qTimesRef = useRef({});

  useEffect(() => { attemptRef.current = attempt; }, [attempt]);
  useEffect(() => { answersRef.current = answers; }, [answers]);
  useEffect(() => { qTimesRef.current = qTimes; }, [qTimes]);

  // ─── Init ────────────────────────────────────────────────────────
  useEffect(() => {
    const init = async () => {
      try {
        setLoading(true);
        let qRes;
        if (type === 'fullmock') qRes = await api.get(`/api/questions/fullmock/${year}`);
        else qRes = await api.get(`/api/questions/topicwise/${encodeURIComponent(subject)}/${encodeURIComponent(topic)}`);
        const qs = qRes.data;
        setQuestions(qs);

        const attRes = await api.post('/api/attempts/start', { examId, examType: type, subject, topic, year });
        const { attempt: att, resumed: isResumed } = attRes.data;
        setAttempt(att);
        setResumed(isResumed);

        const savedAnswers = {}, savedNotes = {}, savedTimes = {}, savedQImgs = {}, savedNImgs = {};
        att.questions.forEach(qa => {
          const qid = (qa.questionId?._id || qa.questionId).toString();
          if (qa.answer) savedAnswers[qid] = qa.answer;
          if (qa.note) savedNotes[qid] = qa.note;
          savedTimes[qid] = qa.timeSpent || 0;
          if (qa.questionImage) savedQImgs[qid] = qa.questionImage;
          if (qa.noteImage) savedNImgs[qid] = qa.noteImage;
        });
        setAnswers(savedAnswers);
        setNotes(savedNotes);
        setQTimes(savedTimes);
        setQuestionImages(savedQImgs);
        setNoteImages(savedNImgs);

        const startIdx = isResumed ? (att.lastQuestionIndex || 0) : 0;
        setCurrent(startIdx);

        if (type === 'fullmock') {
          const duration = calcDuration(qs.length);
          const elapsed = att.elapsedTime || 0;
          setGlobalTime(Math.max(0, duration - elapsed));
        }
      } catch (err) {
        toast.error('Failed to load exam');
      } finally { setLoading(false); }
    };
    init();
    return () => {
      clearInterval(globalTimerRef.current);
      clearInterval(qTimerRef.current);
      clearInterval(saveProgressRef.current);
    };
  }, []);

  // ─── Global timer ─────────────────────────────────────────────────
  useEffect(() => {
    if (loading || !attempt || type !== 'fullmock' || globalTime === null) return;
    globalTimerRef.current = setInterval(() => {
      setGlobalTime(t => {
        if (t <= 1) { clearInterval(globalTimerRef.current); handleSubmit(true); return 0; }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(globalTimerRef.current);
  }, [loading, attempt, type, globalTime]);

  // ─── Per-question timer ────────────────────────────────────────────
  useEffect(() => {
    if (loading || !questions.length) return;
    clearInterval(qTimerRef.current);
    const qid = questions[current]?._id;
    if (!qid) return;
    setQTime(qTimesRef.current[qid] || 0);
    qTimerRef.current = setInterval(() => {
      setQTime(t => {
        const newT = t + 1;
        setQTimes(prev => { const u = { ...prev, [qid]: newT }; qTimesRef.current = u; return u; });
        return newT;
      });
    }, 1000);
    return () => clearInterval(qTimerRef.current);
  }, [current, loading, questions]);

  // ─── Auto-save every 15s ──────────────────────────────────────────
  useEffect(() => {
    if (!attempt) return;
    saveProgressRef.current = setInterval(() => saveProgress(), 15000);
    return () => clearInterval(saveProgressRef.current);
  }, [attempt, current]);

  const saveProgress = useCallback(async () => {
    const att = attemptRef.current;
    const qs = questions;
    if (!att || !qs.length) return;
    try {
      const q = qs[current];
      if (q) {
        await api.patch(`/api/attempts/${att._id}/question/${q._id}`, {
          answer: answersRef.current[q._id] || null,
          timeSpent: qTimesRef.current[q._id] || 0
        });
      }
      const elapsed = type === 'fullmock'
        ? calcDuration(qs.length) - (globalTime || 0)
        : Object.values(qTimesRef.current).reduce((a, b) => a + b, 0);
      await api.patch(`/api/attempts/${att._id}/progress`, { lastQuestionIndex: current, elapsedTime: elapsed });
    } catch {}
  }, [current, type, globalTime, questions]);

  // ─── Navigate ─────────────────────────────────────────────────────
  const goTo = async (idx) => {
    if (!attempt || idx < 0 || idx >= questions.length) return;
    const q = questions[current];
    if (q) {
      await api.patch(`/api/attempts/${attempt._id}/question/${q._id}`, {
        answer: answersRef.current[q._id] || null,
        timeSpent: qTimesRef.current[q._id] || 0
      }).catch(() => {});
      const elapsed = type === 'fullmock'
        ? calcDuration(questions.length) - (globalTime || 0)
        : Object.values(qTimesRef.current).reduce((a, b) => a + b, 0);
      await api.patch(`/api/attempts/${attempt._id}/progress`, { lastQuestionIndex: idx, elapsedTime: elapsed }).catch(() => {});
    }
    setCurrent(idx);
    setShowNote(false);
  };

  const selectAnswer = (qid, val) => setAnswers(prev => ({ ...prev, [qid]: val }));
  const clearAnswer = (qid) => setAnswers(prev => { const n = { ...prev }; delete n[qid]; return n; });

  const saveNote = async (qid, note) => {
    setNotes(prev => ({ ...prev, [qid]: note }));
    if (!attempt) return;
    api.patch(`/api/attempts/${attempt._id}/note/${qid}`, { note }).catch(() => {});
  };

  // ─── Image save handlers ──────────────────────────────────────────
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

  // ─── Submit ───────────────────────────────────────────────────────
  const handleSubmit = async (autoSubmit = false) => {
    if (!autoSubmit && !showSubmitModal) { setShowSubmitModal(true); return; }
    setSubmitting(true);
    clearInterval(globalTimerRef.current);
    clearInterval(qTimerRef.current);
    try {
      await Promise.all(questions.map(q =>
        api.patch(`/api/attempts/${attempt._id}/question/${q._id}`, {
          answer: answersRef.current[q._id] || null,
          timeSpent: qTimesRef.current[q._id] || 0
        }).catch(() => {})
      ));
      const elapsed = type === 'fullmock'
        ? calcDuration(questions.length) - (globalTime || 0)
        : Object.values(qTimesRef.current).reduce((a, b) => a + b, 0);
      await api.post(`/api/attempts/${attempt._id}/submit`, { totalTime: elapsed });
      toast.success('Exam submitted!');
      navigate(`/review/${type}/${id}`);
    } catch {
      toast.error('Submit failed');
      setSubmitting(false);
    }
  };

  const fmt = (s) => {
    if (s === null || s === undefined) return '--:--';
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
    return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  };

  const attempted = Object.keys(answers).length;
  const unattempted = questions.length - attempted;

  if (loading) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)', flexDirection: 'column', gap: '16px' }}>
      <div className="spinner" />
      <p style={{ color: 'var(--text2)', fontSize: '14px' }}>Loading exam...</p>
    </div>
  );

  const q = questions[current];
  if (!q) return <div className="page">No questions found.</div>;
  const qid = q._id;
  const answered = answers[qid];
  const timerWarning = type === 'fullmock' && globalTime !== null && globalTime < 600;

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', flexDirection: 'column' }}>
      {resumed && (
        <div style={{ background: 'var(--yellow-bg)', borderBottom: '1px solid rgba(227,179,65,0.3)', padding: '7px 24px', textAlign: 'center', fontSize: '12px', color: 'var(--yellow)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px' }}>
          ▶ Resuming from Q.{current + 1} — previous answers preserved
          <button onClick={() => setResumed(false)} style={{ background: 'none', border: 'none', color: 'var(--yellow)', cursor: 'pointer', fontSize: '15px', lineHeight: 1 }}>×</button>
        </div>
      )}

      {/* Header */}
      <header style={{ background: 'var(--bg2)', borderBottom: '1px solid var(--border)', padding: '0 20px', height: '52px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 100 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <span style={{ fontFamily: 'var(--mono)', fontWeight: 700, color: 'var(--accent2)', fontSize: '14px' }}>GATE·CSE</span>
          <span style={{ fontSize: '12px', color: 'var(--text3)' }}>{type === 'fullmock' ? `Full Mock ${year}` : `${subject} — ${topic}`}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '10px', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>{type === 'fullmock' ? 'TIME LEFT' : 'THIS Q'}</div>
            <div style={{ fontFamily: 'var(--mono)', fontWeight: 700, fontSize: '18px', color: timerWarning ? 'var(--red)' : type === 'topicwise' ? 'var(--yellow)' : 'var(--green)', animation: timerWarning ? 'pulse 1s infinite' : 'none' }}>
              {type === 'fullmock' ? fmt(globalTime) : fmt(qTime)}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '10px', fontSize: '12px', fontFamily: 'var(--mono)' }}>
            <span style={{ color: 'var(--green)' }}>✓{attempted}</span>
            <span style={{ color: 'var(--text3)' }}>—{unattempted}</span>
            <span style={{ color: 'var(--text3)' }}>/{questions.length}</span>
          </div>
          <button className="btn btn-danger btn-sm" onClick={() => handleSubmit(false)} disabled={submitting}>Submit</button>
        </div>
      </header>

      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Main */}
        <main style={{ flex: 1, padding: '28px 28px 40px', overflowY: 'auto' }}>
          <div style={{ maxWidth: '720px', margin: '0 auto' }}>

            {/* Q meta */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px', flexWrap: 'wrap' }}>
              <span style={{ fontFamily: 'var(--mono)', fontSize: '12px', color: 'var(--text3)' }}>Q.{current + 1}/{questions.length}</span>
              <span className={`badge ${q.type === 'MCQ' ? 'badge-blue' : 'badge-yellow'}`}>{q.type}</span>
              <span className="badge badge-purple">{q.marks}M</span>
              <span className="badge badge-red">-{q.negative}</span>
              <span style={{ fontSize: '11px', color: 'var(--text3)', marginLeft: 'auto' }}>{q.subject} › {q.topic}</span>
            </div>

            {/* Question text */}
            <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', padding: '24px', marginBottom: q.image || questionImages[qid] ? '0' : '20px', fontSize: '15px', lineHeight: 1.8 }}>
              {q.question}
            </div>

            {/* Question images block — original + user uploaded */}
            {(q.image && q.image !== "null" || questionImages[qid]) && (
              <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderTop: q.image ? 'none' : '1px solid var(--border)', borderRadius: q.image ? '0 0 var(--radius-lg) var(--radius-lg)' : 'var(--radius-lg)', padding: '12px 24px 20px', marginBottom: '20px' }}>
                {/* Original question image (from JSON) */}
                {q.image && q.image !== "null" && (
                  <div style={{ marginBottom: questionImages[qid] ? '16px' : '0' }}>
                    <div style={{ fontSize: '10px', color: 'var(--text3)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Question Diagram</div>
                    <img src={q.image && q.image !== "null" ? q.image : ""} alt="question" style={{ maxWidth: '100%', maxHeight: '280px', borderRadius: 'var(--radius-sm)', objectFit: 'contain', background: '#fff', padding: '4px' }} onError={e => { e.target.style.display = 'none'; }} />
                  </div>
                )}
                {/* User uploaded question image */}
                <ImageUploader
                  label="Your Reference Image"
                  currentUrl={questionImages[qid] || null}
                  onSave={(url) => saveQuestionImage(qid, url)}
                  onRemove={() => saveQuestionImage(qid, null)}
                />
              </div>
            )}

            {/* If no images at all, still show image uploader */}
            {(!q.image || q.image === "null") && !questionImages[qid] && (
              <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '12px 16px', marginBottom: '20px' }}>
                <ImageUploader
                  label="Add Reference Image"
                  currentUrl={null}
                  onSave={(url) => saveQuestionImage(qid, url)}
                  onRemove={() => saveQuestionImage(qid, null)}
                />
              </div>
            )}

            {/* MCQ Options */}
            {q.type === 'MCQ' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '20px' }}>
                {(Array.isArray(q.options) ? q.options : []).map((opt, i) => {
                  const letter = ['A', 'B', 'C', 'D'][i];
                  const selected = answered === letter;
                  return (
                    <button key={i} onClick={() => selectAnswer(qid, letter)} style={{
                      display: 'flex', alignItems: 'flex-start', gap: '12px', padding: '14px 18px',
                      borderRadius: 'var(--radius)', textAlign: 'left', width: '100%',
                      background: selected ? 'var(--accent-dim)' : 'var(--bg2)',
                      border: `1px solid ${selected ? 'var(--accent)' : 'var(--border)'}`,
                      color: selected ? 'var(--accent2)' : 'var(--text)',
                      fontSize: '14px', fontFamily: 'var(--font)', lineHeight: 1.6, cursor: 'pointer', transition: 'all var(--transition)'
                    }}>
                      <span style={{ minWidth: '26px', height: '26px', borderRadius: '50%', background: selected ? 'var(--accent)' : 'var(--bg3)', border: `1px solid ${selected ? 'var(--accent)' : 'var(--border2)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--mono)', fontSize: '12px', fontWeight: 700, color: selected ? '#fff' : 'var(--text2)', flexShrink: 0, marginTop: '2px' }}>
                        {letter}
                      </span>
                      {opt.replace(/^[A-D]\.\s*/, '')}
                    </button>
                  );
                })}
              </div>
            )}

            {/* NAT */}
            {q.type === 'NAT' && (
              <div style={{ marginBottom: '20px' }}>
                <label style={{ fontSize: '12px', color: 'var(--text2)', marginBottom: '6px', display: 'block' }}>Numeric answer:</label>
                <input type="number" step="any" value={answered || ''} onChange={e => selectAnswer(qid, e.target.value)}
                  placeholder="Enter your answer..." style={{ maxWidth: '280px', fontSize: '16px', fontFamily: 'var(--mono)', padding: '10px 14px' }} />
              </div>
            )}

            {/* Action buttons */}
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '20px' }}>
              {answered && <button className="btn btn-ghost btn-sm" onClick={() => clearAnswer(qid)}>✕ Clear</button>}
              <button className="btn btn-sm" onClick={() => setShowNote(!showNote)} style={{
                background: (notes[qid] || noteImages[qid]) ? 'var(--yellow-bg)' : 'var(--bg3)',
                color: (notes[qid] || noteImages[qid]) ? 'var(--yellow)' : 'var(--text2)',
                border: `1px solid ${(notes[qid] || noteImages[qid]) ? 'rgba(227,179,65,0.3)' : 'var(--border2)'}`,
              }}>📝 {showNote ? 'Hide Notes' : (notes[qid] || noteImages[qid]) ? 'Edit Notes' : 'Add Notes'}</button>
              <div style={{ marginLeft: 'auto', display: 'flex', gap: '6px' }}>
                <button className="btn btn-ghost btn-sm" onClick={() => goTo(current - 1)} disabled={current === 0}>← Prev</button>
                <button className="btn btn-primary btn-sm" onClick={() => goTo(current + 1)} disabled={current === questions.length - 1}>Next →</button>
              </div>
            </div>

            {/* Notes panel */}
            {showNote && (
              <div style={{ background: 'var(--bg2)', border: '1px solid rgba(227,179,65,0.3)', borderRadius: 'var(--radius-lg)', padding: '16px', animation: 'fadeIn 0.2s ease' }}>
                <div style={{ fontSize: '12px', color: 'var(--yellow)', fontWeight: 600, marginBottom: '10px' }}>📝 Notes — preserved across retests</div>
                <textarea rows={4} value={notes[qid] || ''} onChange={e => saveNote(qid, e.target.value)}
                  placeholder="Write your notes here..."
                  style={{ width: '100%', resize: 'vertical', background: 'var(--bg3)', border: '1px solid var(--border2)', borderRadius: 'var(--radius-sm)', padding: '10px', fontSize: '13px', color: 'var(--text)', lineHeight: 1.7 }} />

                {/* Note image uploader */}
                <div style={{ marginTop: '10px', borderTop: '1px solid var(--border)', paddingTop: '12px' }}>
                  <ImageUploader
                    label="Note Image (diagram / answer reference)"
                    currentUrl={noteImages[qid] || null}
                    onSave={(url) => saveNoteImage(qid, url)}
                    onRemove={() => saveNoteImage(qid, null)}
                  />
                </div>
              </div>
            )}

            {type === 'topicwise' && (
              <div style={{ marginTop: '20px', padding: '8px 14px', background: 'var(--bg3)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text2)' }}>
                <span>Total time</span>
                <span style={{ fontFamily: 'var(--mono)', color: 'var(--accent2)' }}>{fmt(Object.values(qTimes).reduce((a, b) => a + b, 0))}</span>
              </div>
            )}
          </div>
        </main>

        {/* Sidebar */}
        <aside style={{ width: '220px', background: 'var(--bg2)', borderLeft: '1px solid var(--border)', padding: '16px 12px', overflowY: 'auto', flexShrink: 0 }}>
          <div style={{ fontSize: '11px', fontFamily: 'var(--mono)', color: 'var(--text3)', marginBottom: '10px' }}>QUESTION MAP</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '5px' }}>
            {questions.map((qq, i) => {
              const isAnswered = !!answers[qq._id];
              const isCurrent = i === current;
              const hasNote = !!(notes[qq._id] || noteImages[qq._id]);
              const hasQImg = !!questionImages[qq._id];
              return (
                <button key={i} onClick={() => goTo(i)} style={{
                  width: '34px', height: '34px', borderRadius: 'var(--radius-sm)', fontFamily: 'var(--mono)', fontSize: '11px', fontWeight: 600,
                  background: isCurrent ? 'var(--accent)' : isAnswered ? 'var(--green-bg)' : 'var(--bg3)',
                  border: `1px solid ${isCurrent ? 'var(--accent)' : isAnswered ? 'rgba(63,185,80,0.3)' : 'var(--border)'}`,
                  color: isCurrent ? '#fff' : isAnswered ? 'var(--green)' : 'var(--text2)',
                  cursor: 'pointer', transition: 'all 0.1s', position: 'relative'
                }}>
                  {i + 1}
                  {hasNote && <span style={{ position: 'absolute', top: 1, right: 1, width: 4, height: 4, borderRadius: '50%', background: 'var(--yellow)' }} />}
                  {hasQImg && <span style={{ position: 'absolute', bottom: 1, right: 1, width: 4, height: 4, borderRadius: '50%', background: 'var(--purple)' }} />}
                </button>
              );
            })}
          </div>

          <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {[['var(--green-bg)', 'rgba(63,185,80,0.3)', `Answered (${attempted})`],
              ['var(--bg3)', 'var(--border)', `Not answered (${unattempted})`],
              ['var(--accent)', 'var(--accent)', 'Current']
            ].map(([bg, bd, lbl]) => (
              <div key={lbl} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--text2)' }}>
                <span style={{ width: 10, height: 10, borderRadius: 2, background: bg, border: `1px solid ${bd}`, display: 'inline-block', flexShrink: 0 }} />
                {lbl}
              </div>
            ))}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--text2)' }}>
              <span style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--yellow)', display: 'inline-block' }} /> Note
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--text2)' }}>
              <span style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--purple)', display: 'inline-block' }} /> Image
            </div>
          </div>

          <div style={{ marginTop: '16px', padding: '10px', background: 'var(--bg3)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
            <div style={{ fontSize: '10px', fontFamily: 'var(--mono)', color: 'var(--text3)', marginBottom: '5px' }}>PROGRESS</div>
            <div style={{ height: '4px', background: 'var(--bg4)', borderRadius: '2px', overflow: 'hidden', marginBottom: '5px' }}>
              <div style={{ height: '100%', borderRadius: '2px', width: `${(attempted / questions.length) * 100}%`, background: 'var(--accent)', transition: 'width 0.3s ease' }} />
            </div>
            <div style={{ fontSize: '11px', color: 'var(--text2)', fontFamily: 'var(--mono)' }}>{attempted}/{questions.length}</div>
          </div>
        </aside>
      </div>

      {/* Submit Modal */}
      {showSubmitModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999 }}>
          <div className="card fade-in" style={{ maxWidth: '400px', width: '90%', padding: '24px' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '8px' }}>Submit Exam?</h2>
            <p style={{ color: 'var(--text2)', fontSize: '13px', marginBottom: '18px' }}>
              Answered <strong style={{ color: 'var(--green)' }}>{attempted}</strong> of <strong>{questions.length}</strong>.
              {unattempted > 0 && <> <strong style={{ color: 'var(--yellow)' }}>{unattempted}</strong> unattempted.</>}
            </p>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button className="btn btn-ghost" style={{ flex: 1, justifyContent: 'center' }} onClick={() => setShowSubmitModal(false)}>Continue</button>
              <button className="btn btn-primary" style={{ flex: 1, justifyContent: 'center' }} onClick={() => handleSubmit(true)} disabled={submitting}>
                {submitting ? <span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} /> : 'Submit Now'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
