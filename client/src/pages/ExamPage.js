import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';

// Dynamic timer: 65 questions = 3hr, scale proportionally
const calcDuration = (totalQuestions) => Math.round((totalQuestions / 65) * 3 * 3600);

export default function ExamPage() {
  const { type, id } = useParams();
  const navigate = useNavigate();

  const [subject, topic] = type === 'topicwise' ? id.split('__').map(decodeURIComponent) : [null, null];
  const year = type === 'fullmock' ? parseInt(id) : null;
  const examId = type === 'fullmock' ? `fullmock-${year}` : `topicwise-${id}`;

  const [attempt, setAttempt] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState({});
  const [notes, setNotes] = useState({});
  const [showNote, setShowNote] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [resumed, setResumed] = useState(false);

  // Timers
  const [globalTime, setGlobalTime] = useState(null); // countdown for fullmock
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

  // ─── Init ────────────────────────────────────────────────────────────
  useEffect(() => {
    const init = async () => {
      try {
        setLoading(true);
        let qRes;
        if (type === 'fullmock') qRes = await axios.get(`/api/questions/fullmock/${year}`);
        else qRes = await axios.get(`/api/questions/topicwise/${encodeURIComponent(subject)}/${encodeURIComponent(topic)}`);
        const qs = qRes.data;
        setQuestions(qs);

        const attRes = await axios.post('/api/attempts/start', { examId, examType: type, subject, topic, year });
        const { attempt: att, resumed: isResumed } = attRes.data;
        setAttempt(att);
        setResumed(isResumed);

        // Restore saved state
        const savedAnswers = {}, savedNotes = {}, savedTimes = {};
        att.questions.forEach(qa => {
          const qid = (qa.questionId?._id || qa.questionId).toString();
          if (qa.answer) savedAnswers[qid] = qa.answer;
          if (qa.note) savedNotes[qid] = qa.note;
          savedTimes[qid] = qa.timeSpent || 0;
        });
        setAnswers(savedAnswers);
        setNotes(savedNotes);
        setQTimes(savedTimes);

        // Resume position
        const startIdx = isResumed ? (att.lastQuestionIndex || 0) : 0;
        setCurrent(startIdx);

        // Full mock: restore timer from elapsed
        if (type === 'fullmock') {
          const duration = calcDuration(qs.length);
          const elapsed = att.elapsedTime || 0;
          setGlobalTime(Math.max(0, duration - elapsed));
        }
      } catch (err) {
        toast.error('Failed to load exam');
      } finally {
        setLoading(false);
      }
    };
    init();
    return () => {
      clearInterval(globalTimerRef.current);
      clearInterval(qTimerRef.current);
      clearInterval(saveProgressRef.current);
    };
  }, []);

  // ─── Global timer (fullmock) ─────────────────────────────────────────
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

  // ─── Per-question timer (topicwise + fullmock per-q tracking) ────────
  useEffect(() => {
    if (loading || !questions.length) return;
    clearInterval(qTimerRef.current);
    const qid = questions[current]?._id;
    if (!qid) return;
    setQTime(qTimesRef.current[qid] || 0);
    qTimerRef.current = setInterval(() => {
      setQTime(t => {
        const newT = t + 1;
        setQTimes(prev => {
          const updated = { ...prev, [qid]: newT };
          qTimesRef.current = updated;
          return updated;
        });
        return newT;
      });
    }, 1000);
    return () => clearInterval(qTimerRef.current);
  }, [current, loading, questions]);

  // ─── Auto-save progress every 15s ────────────────────────────────────
  useEffect(() => {
    if (!attempt) return;
    saveProgressRef.current = setInterval(() => {
      saveProgress();
    }, 15000);
    return () => clearInterval(saveProgressRef.current);
  }, [attempt, current]);

  const saveProgress = useCallback(async () => {
    const att = attemptRef.current;
    const qs = questions;
    if (!att || !qs.length) return;
    try {
      const q = qs[current];
      if (q) {
        await axios.patch(`/api/attempts/${att._id}/question/${q._id}`, {
          answer: answersRef.current[q._id] || null,
          timeSpent: qTimesRef.current[q._id] || 0
        });
      }
      const elapsed = type === 'fullmock'
        ? calcDuration(qs.length) - (globalTime || 0)
        : Object.values(qTimesRef.current).reduce((a, b) => a + b, 0);
      await axios.patch(`/api/attempts/${att._id}/progress`, { lastQuestionIndex: current, elapsedTime: elapsed });
    } catch {}
  }, [current, type, globalTime, questions]);

  // ─── Navigate ─────────────────────────────────────────────────────────
  const goTo = async (idx) => {
    if (!attempt || idx < 0 || idx >= questions.length) return;
    const q = questions[current];
    if (q) {
      await axios.patch(`/api/attempts/${attempt._id}/question/${q._id}`, {
        answer: answersRef.current[q._id] || null,
        timeSpent: qTimesRef.current[q._id] || 0
      }).catch(() => {});
      await axios.patch(`/api/attempts/${attempt._id}/progress`, {
        lastQuestionIndex: idx,
        elapsedTime: type === 'fullmock' ? calcDuration(questions.length) - (globalTime || 0) : Object.values(qTimesRef.current).reduce((a, b) => a + b, 0)
      }).catch(() => {});
    }
    setCurrent(idx);
    setShowNote(false);
  };

  const selectAnswer = (qid, val) => setAnswers(prev => ({ ...prev, [qid]: val }));
  const clearAnswer = (qid) => setAnswers(prev => { const n = { ...prev }; delete n[qid]; return n; });

  const saveNote = async (qid, note) => {
    setNotes(prev => ({ ...prev, [qid]: note }));
    if (!attempt) return;
    axios.patch(`/api/attempts/${attempt._id}/note/${qid}`, { note }).catch(() => {});
  };

  // ─── Submit ───────────────────────────────────────────────────────────
  const handleSubmit = async (autoSubmit = false) => {
    if (!autoSubmit && !showSubmitModal) { setShowSubmitModal(true); return; }
    setSubmitting(true);
    clearInterval(globalTimerRef.current);
    clearInterval(qTimerRef.current);

    try {
      await Promise.all(questions.map(q =>
        axios.patch(`/api/attempts/${attempt._id}/question/${q._id}`, {
          answer: answersRef.current[q._id] || null,
          timeSpent: qTimesRef.current[q._id] || 0
        }).catch(() => {})
      ));

      const elapsed = type === 'fullmock'
        ? calcDuration(questions.length) - (globalTime || 0)
        : Object.values(qTimesRef.current).reduce((a, b) => a + b, 0);
      await axios.post(`/api/attempts/${attempt._id}/submit`, { totalTime: elapsed });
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
      {/* Resumed toast */}
      {resumed && (
        <div style={{ background: 'var(--yellow-bg)', border: '1px solid rgba(245,158,11,0.3)', padding: '8px 24px', textAlign: 'center', fontSize: '13px', color: 'var(--yellow)' }}>
          ▶ Resuming from where you left off — Q.{current + 1}. Your previous answers are preserved.
          <button onClick={() => setResumed(false)} style={{ marginLeft: '12px', background: 'none', border: 'none', color: 'var(--yellow)', cursor: 'pointer', fontSize: '16px' }}>×</button>
        </div>
      )}

      {/* Header */}
      <header style={{
        background: 'var(--bg2)', borderBottom: '1px solid var(--border)',
        padding: '0 24px', height: '56px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        position: 'sticky', top: 0, zIndex: 100
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <span style={{ fontFamily: 'var(--mono)', fontWeight: 700, color: 'var(--accent2)', fontSize: '15px' }}>GATE·CSE</span>
          <span style={{ fontSize: '13px', color: 'var(--text2)' }}>
            {type === 'fullmock' ? `Full Mock ${year}` : `${subject} — ${topic}`}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '11px', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>
              {type === 'fullmock' ? 'TIME LEFT' : 'THIS QUESTION'}
            </div>
            <div style={{
              fontFamily: 'var(--mono)', fontWeight: 700, fontSize: '20px',
              color: timerWarning ? 'var(--red)' : type === 'topicwise' ? 'var(--yellow)' : 'var(--green)',
              animation: timerWarning ? 'pulse 1s infinite' : 'none'
            }}>
              {type === 'fullmock' ? fmt(globalTime) : fmt(qTime)}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '12px', fontSize: '13px', fontFamily: 'var(--mono)' }}>
            <span style={{ color: 'var(--green)' }}>✓ {attempted}</span>
            <span style={{ color: 'var(--text3)' }}>— {unattempted}</span>
            <span style={{ color: 'var(--text3)', fontSize: '12px' }}>/ {questions.length}</span>
          </div>
          <button className="btn btn-danger btn-sm" onClick={() => handleSubmit(false)} disabled={submitting}>
            Submit Exam
          </button>
        </div>
      </header>

      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Question Panel */}
        <main style={{ flex: 1, padding: '32px', overflowY: 'auto' }}>
          <div style={{ maxWidth: '720px', margin: '0 auto' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
              <span style={{ fontFamily: 'var(--mono)', fontSize: '13px', color: 'var(--text3)' }}>Q.{current + 1} of {questions.length}</span>
              <span className={`badge ${q.type === 'MCQ' ? 'badge-blue' : 'badge-yellow'}`}>{q.type}</span>
              <span className="badge badge-purple">{q.marks} mark{q.marks > 1 ? 's' : ''}</span>
              <span className="badge badge-red">-{q.negative} neg</span>
              <span style={{ fontSize: '12px', color: 'var(--text3)', marginLeft: 'auto' }}>{q.subject} › {q.topic}</span>
            </div>

            {/* Question text */}
            <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', padding: '28px', marginBottom: q.image ? '0' : '24px', fontSize: '16px', lineHeight: 1.8 }}>
              {q.question}
            </div>

            {/* Question image */}
            {q.image && (
              <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderTop: 'none', borderRadius: '0 0 var(--radius-lg) var(--radius-lg)', padding: '16px 28px 24px', marginBottom: '24px', textAlign: 'center' }}>
                <img src={q.image} alt="Question diagram" style={{ maxWidth: '100%', maxHeight: '320px', borderRadius: '8px', objectFit: 'contain', background: '#fff', padding: '8px' }} onError={e => { e.target.style.display = 'none'; }} />
              </div>
            )}

            {/* MCQ Options */}
            {q.type === 'MCQ' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '24px' }}>
                {q.options.map((opt, i) => {
                  const letter = ['A', 'B', 'C', 'D'][i];
                  const selected = answered === letter;
                  return (
                    <button key={i} onClick={() => selectAnswer(qid, letter)} style={{
                      display: 'flex', alignItems: 'flex-start', gap: '14px',
                      padding: '16px 20px', borderRadius: 'var(--radius)', textAlign: 'left',
                      background: selected ? 'var(--accent-glow)' : 'var(--bg2)',
                      border: `1px solid ${selected ? 'var(--accent)' : 'var(--border)'}`,
                      color: selected ? 'var(--accent2)' : 'var(--text)',
                      fontSize: '15px', fontFamily: 'var(--font)', lineHeight: 1.6,
                      transition: 'all 0.15s', cursor: 'pointer', width: '100%'
                    }}>
                      <span style={{
                        minWidth: '28px', height: '28px', borderRadius: '50%',
                        background: selected ? 'var(--accent)' : 'var(--bg3)',
                        border: `1px solid ${selected ? 'var(--accent)' : 'var(--border2)'}`,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontFamily: 'var(--mono)', fontSize: '13px', fontWeight: 700,
                        color: selected ? '#fff' : 'var(--text2)', flexShrink: 0, marginTop: '2px'
                      }}>{letter}</span>
                      {opt.replace(/^[A-D]\.\s*/, '')}
                    </button>
                  );
                })}
              </div>
            )}

            {/* NAT Input */}
            {q.type === 'NAT' && (
              <div style={{ marginBottom: '24px' }}>
                <label style={{ fontSize: '13px', color: 'var(--text2)', marginBottom: '8px', display: 'block' }}>Enter numeric answer:</label>
                <input type="number" step="any" value={answered || ''} onChange={e => selectAnswer(qid, e.target.value)}
                  placeholder="Type your answer..." style={{ maxWidth: '300px', fontSize: '18px', fontFamily: 'var(--mono)', padding: '12px 16px' }} />
              </div>
            )}

            {/* Actions */}
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
              {answered && <button className="btn btn-ghost btn-sm" onClick={() => clearAnswer(qid)}>✕ Clear Response</button>}
              <button className="btn btn-sm" onClick={() => setShowNote(!showNote)} style={{
                background: notes[qid] ? 'var(--yellow-bg)' : 'var(--bg3)',
                color: notes[qid] ? 'var(--yellow)' : 'var(--text2)',
                border: `1px solid ${notes[qid] ? 'rgba(245,158,11,0.3)' : 'var(--border)'}`,
              }}>📝 {notes[qid] ? 'Edit Note' : 'Add Note'}</button>
              <div style={{ marginLeft: 'auto', display: 'flex', gap: '8px' }}>
                <button className="btn btn-ghost btn-sm" onClick={() => goTo(current - 1)} disabled={current === 0}>← Prev</button>
                <button className="btn btn-primary btn-sm" onClick={() => goTo(current + 1)} disabled={current === questions.length - 1}>Next →</button>
              </div>
            </div>

            {showNote && (
              <div style={{ marginTop: '16px', animation: 'fadeIn 0.2s ease' }}>
                <textarea rows={4} value={notes[qid] || ''} onChange={e => saveNote(qid, e.target.value)}
                  placeholder="Add notes... (preserved across retests)"
                  style={{ width: '100%', resize: 'vertical', background: 'var(--bg3)', border: '1px solid var(--yellow)', borderRadius: 'var(--radius)', padding: '12px', fontSize: '14px', color: 'var(--text)', lineHeight: 1.7 }} />
              </div>
            )}

            {/* Total time spent (topicwise) */}
            {type === 'topicwise' && (
              <div style={{ marginTop: '24px', padding: '10px 16px', background: 'var(--bg3)', borderRadius: '8px', border: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', fontSize: '13px', color: 'var(--text2)' }}>
                <span>Total time spent</span>
                <span style={{ fontFamily: 'var(--mono)', color: 'var(--accent2)' }}>{fmt(Object.values(qTimes).reduce((a, b) => a + b, 0))}</span>
              </div>
            )}
          </div>
        </main>

        {/* Sidebar */}
        <aside style={{ width: '240px', background: 'var(--bg2)', borderLeft: '1px solid var(--border)', padding: '20px 16px', overflowY: 'auto', flexShrink: 0 }}>
          <div style={{ fontSize: '12px', fontFamily: 'var(--mono)', color: 'var(--text3)', marginBottom: '12px' }}>QUESTION MAP</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '6px' }}>
            {questions.map((qq, i) => {
              const isAnswered = !!answers[qq._id];
              const isCurrent = i === current;
              const hasNote = !!notes[qq._id];
              return (
                <button key={i} onClick={() => goTo(i)} style={{
                  width: '36px', height: '36px', borderRadius: '6px',
                  fontFamily: 'var(--mono)', fontSize: '12px', fontWeight: 600,
                  background: isCurrent ? 'var(--accent)' : isAnswered ? 'var(--green-bg)' : 'var(--bg3)',
                  border: `1px solid ${isCurrent ? 'var(--accent)' : isAnswered ? 'rgba(34,197,94,0.3)' : 'var(--border)'}`,
                  color: isCurrent ? '#fff' : isAnswered ? 'var(--green)' : 'var(--text2)',
                  cursor: 'pointer', transition: 'all 0.15s', position: 'relative'
                }}>
                  {i + 1}
                  {hasNote && <span style={{ position: 'absolute', top: 2, right: 2, width: 5, height: 5, borderRadius: '50%', background: 'var(--yellow)' }} />}
                </button>
              );
            })}
          </div>

          <div style={{ marginTop: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <Legend color="var(--green-bg)" border="rgba(34,197,94,0.3)" label={`Answered (${attempted})`} />
            <Legend color="var(--bg3)" border="var(--border)" label={`Not answered (${unattempted})`} />
            <Legend color="var(--accent)" border="var(--accent)" label="Current" />
          </div>

          <div style={{ marginTop: '20px', padding: '12px', background: 'var(--bg3)', borderRadius: '8px', border: '1px solid var(--border)' }}>
            <div style={{ fontSize: '11px', fontFamily: 'var(--mono)', color: 'var(--text3)', marginBottom: '6px' }}>PROGRESS</div>
            <div style={{ height: '6px', background: 'var(--bg4)', borderRadius: '3px', overflow: 'hidden', marginBottom: '6px' }}>
              <div style={{ height: '100%', borderRadius: '3px', width: `${(attempted / questions.length) * 100}%`, background: 'var(--accent)', transition: 'width 0.3s ease' }} />
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text2)', fontFamily: 'var(--mono)' }}>{attempted}/{questions.length}</div>
          </div>
        </aside>
      </div>

      {/* Submit Modal */}
      {showSubmitModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999 }}>
          <div className="card fade-in" style={{ maxWidth: '420px', width: '90%' }}>
            <h2 style={{ fontSize: '20px', fontWeight: 700, marginBottom: '8px' }}>Submit Exam?</h2>
            <p style={{ color: 'var(--text2)', fontSize: '14px', marginBottom: '20px' }}>
              You answered <strong style={{ color: 'var(--green)' }}>{attempted}</strong> of <strong>{questions.length}</strong> questions.
              {unattempted > 0 && <> <strong style={{ color: 'var(--yellow)' }}>{unattempted}</strong> are unattempted.</>}
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
              <StatBox label="Answered" value={attempted} color="var(--green)" />
              <StatBox label="Unattempted" value={unattempted} color="var(--yellow)" />
            </div>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button className="btn btn-ghost" style={{ flex: 1, justifyContent: 'center' }} onClick={() => setShowSubmitModal(false)}>Continue Exam</button>
              <button className="btn btn-primary" style={{ flex: 1, justifyContent: 'center' }} onClick={() => handleSubmit(true)} disabled={submitting}>
                {submitting ? <span className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} /> : 'Submit Now'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Legend({ color, border, label }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: 'var(--text2)' }}>
      <span style={{ width: 12, height: 12, borderRadius: 3, background: color, border: `1px solid ${border}`, display: 'inline-block', flexShrink: 0 }} />
      {label}
    </div>
  );
}

function StatBox({ label, value, color }) {
  return (
    <div style={{ background: 'var(--bg3)', borderRadius: '8px', padding: '12px 16px', border: '1px solid var(--border)' }}>
      <div style={{ fontSize: '24px', fontWeight: 700, color, fontFamily: 'var(--mono)' }}>{value}</div>
      <div style={{ fontSize: '12px', color: 'var(--text3)' }}>{label}</div>
    </div>
  );
}
