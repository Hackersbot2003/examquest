import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../utils/api';
import toast from 'react-hot-toast';

export default function ExamsPage() {
  const [tab, setTab] = useState('fullmock');
  const [fullmock, setFullmock] = useState([]);
  const [topicwise, setTopicwise] = useState([]);
  const [loading, setLoading] = useState(true);
  const [ongoingMap, setOngoingMap] = useState({});
  const [submittedMap, setSubmittedMap] = useState({});
  const [openSubjects, setOpenSubjects] = useState({});
  const [debugInfo, setDebugInfo] = useState(null); // ← debug state

  const buildExamId = (type, subject, topic, year) => {
    if (type === 'fullmock') return `fullmock-${year}`;
    // Use raw (not encoded) subject/topic so it matches what's stored in DB
    return `topicwise-${subject}__${topic}`;
  };

  const buildRouteId = (type, subject, topic, year) => {
    if (type === 'fullmock') return String(year);
    return `${encodeURIComponent(subject)}__${encodeURIComponent(topic)}`;
  };

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const [fm, tw] = await Promise.all([
          api.get('/api/exams/fullmock'),
          api.get('/api/exams/topicwise'),
        ]);
        // Keep the UI resilient if a deployed API returns an error object or
        // an older response shape instead of the expected arrays.
        const fullmockPapers = Array.isArray(fm.data) ? fm.data : [];
        const topicPapers = Array.isArray(tw.data)
          ? tw.data.map(subject => ({ ...subject, topics: Array.isArray(subject?.topics) ? subject.topics : [] }))
          : [];
        setFullmock(fullmockPapers);
        setTopicwise(topicPapers);
        if (topicPapers.length > 0) setOpenSubjects({ [topicPapers[0].subject]: true });

        const allIds = [
          ...fullmockPapers.map(p => buildExamId('fullmock', null, null, p.year)),
          ...topicPapers.flatMap(s =>
            (Array.isArray(s.topics) ? s.topics : []).map(t => buildExamId('topicwise', s.subject, t.topic, null))
          ),
        ];

        let ogData = {}, subData = {};
        if (allIds.length) {
          const [og, sub] = await Promise.all([
            api.post('/api/attempts/status-batch', { examIds: allIds }),
            api.post('/api/attempts/submitted-batch', { examIds: allIds }),
          ]);
          ogData = og.data;
          subData = sub.data;
          setOngoingMap(ogData);
          setSubmittedMap(subData);
        }

        // ── DEBUG: show in UI ──
        setDebugInfo({
          allIds,
          ongoingKeys: Object.keys(ogData),
          submittedKeys: Object.keys(subData),
          submittedValues: subData,
        });

      } catch (err) {
        toast.error('Failed to load exams: ' + err.message);
        setDebugInfo({ error: err.message });
      } finally { setLoading(false); }
    };
    load();
  }, []);

  const toggleSubject = (s) => setOpenSubjects(p => ({ ...p, [s]: !p[s] }));

  if (loading) return (
    <div className="page" style={{ display: 'flex', justifyContent: 'center', paddingTop: '80px' }}>
      <div className="spinner" />
    </div>
  );

  return (
    <div className="page fade-in">
      <div style={{ marginBottom: '24px' }}>
        <div className="section-eyebrow">Practice</div>
        <h1 className="section-title">Exams</h1>
      </div>

      {/* ── DEBUG PANEL ── */}
      {debugInfo && (
        <div style={{ marginBottom: '20px', padding: '14px', background: '#0d2137', border: '1px solid #1e3a5f', borderRadius: 'var(--radius)', fontSize: '11px', fontFamily: 'var(--mono)' }}>
          <div style={{ color: '#58a6ff', fontWeight: 700, marginBottom: '8px' }}>🔍 DEBUG INFO</div>

          <div style={{ marginBottom: '6px' }}>
            <span style={{ color: '#8b949e' }}>All exam IDs sent to server ({debugInfo.allIds?.length}):</span>
            {debugInfo.allIds?.map((id, i) => (
              <div key={i} style={{ color: '#e6edf3', paddingLeft: '12px' }}>· {id}</div>
            ))}
          </div>

          <div style={{ marginBottom: '6px' }}>
            <span style={{ color: '#8b949e' }}>Ongoing keys returned ({debugInfo.ongoingKeys?.length}):</span>
            {debugInfo.ongoingKeys?.length === 0
              ? <div style={{ color: '#484f58', paddingLeft: '12px' }}>none</div>
              : debugInfo.ongoingKeys?.map((k, i) => <div key={i} style={{ color: '#e3b341', paddingLeft: '12px' }}>· {k}</div>)
            }
          </div>

          <div style={{ marginBottom: '6px' }}>
            <span style={{ color: '#8b949e' }}>Submitted keys returned ({debugInfo.submittedKeys?.length}):</span>
            {debugInfo.submittedKeys?.length === 0
              ? <div style={{ color: '#484f58', paddingLeft: '12px' }}>none</div>
              : debugInfo.submittedKeys?.map((k, i) => (
                <div key={i} style={{ color: '#3fb950', paddingLeft: '12px' }}>
                  · {k} → ✓{debugInfo.submittedValues[k]?.totalCorrect} ✗{debugInfo.submittedValues[k]?.totalWrong} attempt#{debugInfo.submittedValues[k]?.attemptNumber}
                </div>
              ))
            }
          </div>

          {debugInfo.error && <div style={{ color: '#f85149' }}>Error: {debugInfo.error}</div>}

          <button onClick={() => setDebugInfo(null)} style={{ marginTop: '8px', background: 'none', border: '1px solid #30363d', color: '#8b949e', padding: '3px 8px', borderRadius: '4px', fontSize: '11px', cursor: 'pointer' }}>
            Hide debug
          </button>
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '4px', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '3px', width: 'fit-content', marginBottom: '24px' }}>
        {[['fullmock', '📄 Full Year Papers'], ['topicwise', '📚 Topic-wise']].map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)} style={{
            padding: '6px 16px', borderRadius: 'calc(var(--radius) - 2px)',
            background: tab === key ? 'var(--bg4)' : 'transparent',
            color: tab === key ? 'var(--text)' : 'var(--text2)',
            fontSize: '13px', fontWeight: tab === key ? 600 : 400,
            border: tab === key ? '1px solid var(--border2)' : '1px solid transparent',
            transition: 'all var(--transition)',
          }}>{label}</button>
        ))}
      </div>

      {/* ── Full Mock ── */}
      {tab === 'fullmock' && (
        <div>
          {fullmock.length === 0 ? <Empty msg="No full mock papers yet. Upload via Admin panel." /> : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {fullmock.map(p => {
                const examId = buildExamId('fullmock', null, null, p.year);
                const routeId = buildRouteId('fullmock', null, null, p.year);
                const ongoing = ongoingMap[examId];
                const submitted = submittedMap[examId];
                const ongoingAnswered = ongoing ? ongoing.questions.filter(q => q.answer).length : 0;
                return (
                  <div key={p.year} style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '14px 18px', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', transition: 'border-color var(--transition)' }}
                    onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--border2)'}
                    onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border)'}
                  >
                    <div style={{ minWidth: '80px' }}>
                      <div style={{ fontFamily: 'var(--mono)', fontWeight: 700, fontSize: '18px', color: 'var(--accent2)' }}>{p.year}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text3)' }}>{p.count} questions</div>
                    </div>
                    {submitted ? (
                      <div style={{ display: 'flex', gap: '16px', flex: 1 }}>
                        <Stat label="Correct" value={submitted.totalCorrect} color="var(--green)" />
                        <Stat label="Wrong" value={submitted.totalWrong} color="var(--red)" />
                        <Stat label="Skipped" value={submitted.totalQuestions - submitted.totalAttempted} color="var(--text3)" />
                        <Stat label="Score" value={submitted.totalMarks} color="var(--yellow)" />
                        <Stat label="Attempt" value={`#${submitted.attemptNumber}`} color="var(--text3)" />
                      </div>
                    ) : ongoing ? (
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: '11px', color: 'var(--yellow)', marginBottom: '4px', fontFamily: 'var(--mono)' }}>In progress · {ongoingAnswered}/{ongoing.questions.length}</div>
                        <div style={{ height: '3px', background: 'var(--bg4)', borderRadius: '2px', overflow: 'hidden' }}>
                          <div style={{ height: '100%', background: 'var(--yellow)', borderRadius: '2px', width: `${ongoing.questions.length > 0 ? (ongoingAnswered / ongoing.questions.length) * 100 : 0}%` }} />
                        </div>
                      </div>
                    ) : <div style={{ flex: 1 }} />}
                    <div style={{ display: 'flex', gap: '6px', flexShrink: 0, alignItems: 'center' }}>
                      {ongoing
                        ? <Link to={`/exam/fullmock/${routeId}`} className="btn btn-sm" style={{ background: 'var(--yellow-bg)', color: 'var(--yellow)', border: '1px solid rgba(227,179,65,0.3)' }}>▶ Continue</Link>
                        : <Link to={`/exam/fullmock/${routeId}`} className="btn btn-primary btn-sm">▶ {submitted ? 'Start New' : 'Start'}</Link>
                      }
                      {submitted && <RetestBtn examId={examId} examType="fullmock" year={p.year} routeId={routeId} />}
                      {submitted && <Link to={`/review/fullmock/${routeId}`} className="btn btn-ghost btn-sm">Review</Link>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── Topic-wise ── */}
      {tab === 'topicwise' && (
        <div>
          {topicwise.length === 0 ? <Empty msg="No topic-wise questions yet. Upload via Admin panel." /> : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              {topicwise.map(s => (
                <div key={s.subject}>
                  <div className={`topic-row ${openSubjects[s.subject] ? 'open' : ''}`} onClick={() => toggleSubject(s.subject)} style={{ fontWeight: 600 }}>
                    <span className="chevron">▶</span>
                    <span style={{ flex: 1, fontSize: '14px' }}>{s.subject}</span>
                    <span className="badge badge-blue">{s.topics.length} topics</span>
                    <span style={{ fontSize: '11px', color: 'var(--text3)' }}>{s.topics.reduce((a, t) => a + t.count, 0)} questions</span>
                  </div>

                  {openSubjects[s.subject] && (
                    <div style={{ marginLeft: '20px', borderLeft: '2px solid var(--border)', paddingLeft: '16px', marginBottom: '8px', marginTop: '3px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                      {s.topics.map(t => {
                        const examId = buildExamId('topicwise', s.subject, t.topic, null);
                        const routeId = buildRouteId('topicwise', s.subject, t.topic, null);
                        const ongoing = ongoingMap[examId];
                        const submitted = submittedMap[examId];
                        const ongoingAnswered = ongoing ? ongoing.questions.filter(q => q.answer).length : 0;

                        return (
                          <div key={t.topic} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '9px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid transparent', transition: 'all var(--transition)' }}
                            onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg3)'; e.currentTarget.style.borderColor = 'var(--border)'; }}
                            onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.borderColor = 'transparent'; }}
                          >
                            <span style={{ flex: 1, fontSize: '13px', color: 'var(--text)' }}>{t.topic}</span>
                            <span style={{ fontSize: '11px', color: 'var(--text3)', fontFamily: 'var(--mono)', flexShrink: 0 }}>{t.count} Q</span>

                            {/* inline examId for debug */}
                            <span style={{ fontSize: '10px', color: '#1e3a5f', fontFamily: 'var(--mono)', flexShrink: 0, maxWidth: '160px', overflow: 'hidden', textOverflow: 'ellipsis' }} title={examId}>{examId}</span>

                            {submitted ? (
                              <div style={{ display: 'flex', gap: '8px', flexShrink: 0, alignItems: 'center' }}>
                                <span style={{ fontSize: '11px', color: 'var(--green)', fontFamily: 'var(--mono)' }}>✓{submitted.totalCorrect}</span>
                                <span style={{ fontSize: '11px', color: 'var(--red)', fontFamily: 'var(--mono)' }}>✗{submitted.totalWrong}</span>
                                <span style={{ fontSize: '11px', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>—{submitted.totalQuestions - submitted.totalAttempted}</span>
                                <span style={{ fontSize: '10px', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>#{submitted.attemptNumber}</span>
                              </div>
                            ) : null}

                            {ongoing && (
                              <span style={{ fontSize: '11px', color: 'var(--yellow)', flexShrink: 0, fontFamily: 'var(--mono)' }}>● {ongoingAnswered}/{ongoing.questions.length}</span>
                            )}

                            <div style={{ display: 'flex', gap: '4px', flexShrink: 0, alignItems: 'center' }}>
                              {ongoing
                                ? <Link to={`/exam/topicwise/${routeId}`} className="btn btn-sm" style={{ background: 'var(--yellow-bg)', color: 'var(--yellow)', border: '1px solid rgba(227,179,65,0.25)', fontSize: '11px', padding: '3px 9px' }}>▶ Continue</Link>
                                : <Link to={`/exam/topicwise/${routeId}`} className="btn btn-primary btn-sm" style={{ fontSize: '11px', padding: '3px 9px' }}>▶ {submitted ? 'Start New' : 'Start'}</Link>
                              }
                              {submitted && <RetestBtn examId={examId} examType="topicwise" subject={s.subject} topic={t.topic} routeId={routeId} />}
                              {submitted && <Link to={`/review/topicwise/${routeId}`} className="btn btn-ghost btn-sm" style={{ fontSize: '11px', padding: '3px 9px' }}>Review</Link>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function RetestBtn({ examId, examType, year, subject, topic, routeId }) {
  const navigate = useNavigate();
  const [loading, setLoading] = React.useState(false);
  const handleRetest = async (e) => {
    e.preventDefault();
    if (!window.confirm('Reset answers & timer? Notes and images kept.')) return;
    try {
      setLoading(true);
      await api.post('/api/attempts/retest', { examId, examType, subject, topic, year });
      navigate(`/exam/${examType}/${routeId}`);
    } catch { toast.error('Failed to start retest'); }
    finally { setLoading(false); }
  };
  return (
    <button onClick={handleRetest} disabled={loading} className="btn btn-sm"
      style={{ fontSize: '11px', padding: '3px 9px', background: 'var(--orange-bg)', color: 'var(--orange)', border: '1px solid rgba(240,136,62,0.25)' }}>
      {loading ? '...' : '↺ Retest'}
    </button>
  );
}

function Stat({ label, value, color }) {
  return (
    <div>
      <div style={{ fontFamily: 'var(--mono)', fontWeight: 700, fontSize: '15px', color }}>{value}</div>
      <div style={{ fontSize: '10px', color: 'var(--text3)' }}>{label}</div>
    </div>
  );
}

function Empty({ msg }) {
  return (
    <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text3)', border: '1px dashed var(--border2)', borderRadius: 'var(--radius-lg)' }}>
      <div style={{ fontSize: '28px', marginBottom: '10px' }}>📭</div>
      <p style={{ fontSize: '13px' }}>{msg}</p>
    </div>
  );
}
