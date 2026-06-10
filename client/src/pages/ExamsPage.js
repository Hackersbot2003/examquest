import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';

export default function ExamsPage() {
  const [tab, setTab] = useState('fullmock');
  const [fullmock, setFullmock] = useState([]);
  const [topicwise, setTopicwise] = useState([]);
  const [loading, setLoading] = useState(true);
  const [ongoingMap, setOngoingMap] = useState({});
  const [submittedMap, setSubmittedMap] = useState({});
  const [openSubjects, setOpenSubjects] = useState({});

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const [fm, tw] = await Promise.all([
          axios.get('/api/exams/fullmock'),
          axios.get('/api/exams/topicwise'),
        ]);
        setFullmock(fm.data);
        setTopicwise(tw.data);
        if (tw.data.length > 0) setOpenSubjects({ [tw.data[0].subject]: true });

        const allIds = [
          ...fm.data.map(p => `fullmock-${p.year}`),
          ...tw.data.flatMap(s => s.topics.map(t =>
            `topicwise-${encodeURIComponent(s.subject)}__${encodeURIComponent(t.topic)}`
          )),
        ];
        if (allIds.length) {
          const [og, sub] = await Promise.all([
            axios.post('/api/attempts/status-batch', { examIds: allIds }),
            axios.post('/api/attempts/submitted-batch', { examIds: allIds }),
          ]);
          setOngoingMap(og.data);
          setSubmittedMap(sub.data);
        }
      } catch { toast.error('Failed to load exams'); }
      finally { setLoading(false); }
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

      {/* Full Mock Tab */}
      {tab === 'fullmock' && (
        <div>
          {fullmock.length === 0 ? <Empty msg="No full mock papers yet. Upload via Admin panel." /> : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {fullmock.map(p => {
                const examId = `fullmock-${p.year}`;
                const ongoing = ongoingMap[examId];
                const submitted = submittedMap[examId];
                const ongoingAnswered = ongoing ? ongoing.questions.filter(q => q.answer).length : 0;
                return (
                  <div key={p.year} style={{
                    display: 'flex', alignItems: 'center', gap: '16px',
                    padding: '14px 18px', background: 'var(--bg2)',
                    border: '1px solid var(--border)', borderRadius: 'var(--radius)',
                    transition: 'border-color var(--transition)',
                  }}
                    onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--border2)'}
                    onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border)'}
                  >
                    {/* Year */}
                    <div style={{ minWidth: '80px' }}>
                      <div style={{ fontFamily: 'var(--mono)', fontWeight: 700, fontSize: '18px', color: 'var(--accent2)' }}>{p.year}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text3)' }}>{p.count} questions</div>
                    </div>

                    {/* Stats */}
                    {submitted && (
                      <div style={{ display: 'flex', gap: '16px', flex: 1 }}>
                        <Stat label="Correct" value={submitted.totalCorrect} color="var(--green)" />
                        <Stat label="Wrong" value={submitted.totalWrong} color="var(--red)" />
                        <Stat label="Skipped" value={submitted.totalQuestions - submitted.totalAttempted} color="var(--text3)" />
                        <Stat label="Score" value={submitted.totalMarks} color="var(--yellow)" />
                      </div>
                    )}

                    {/* Ongoing bar */}
                    {ongoing && (
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: '11px', color: 'var(--yellow)', marginBottom: '4px', fontFamily: 'var(--mono)' }}>
                          In progress · {ongoingAnswered}/{ongoing.questions.length}
                        </div>
                        <div style={{ height: '3px', background: 'var(--bg4)', borderRadius: '2px', overflow: 'hidden' }}>
                          <div style={{ height: '100%', background: 'var(--yellow)', borderRadius: '2px', width: `${ongoing.questions.length > 0 ? (ongoingAnswered / ongoing.questions.length) * 100 : 0}%` }} />
                        </div>
                      </div>
                    )}

                    {!submitted && !ongoing && <div style={{ flex: 1 }} />}

                    {/* Actions */}
                    <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                      {ongoing ? (
                        <Link to={`/exam/fullmock/${p.year}`} className="btn btn-sm" style={{ background: 'var(--yellow-bg)', color: 'var(--yellow)', border: '1px solid rgba(227,179,65,0.3)' }}>▶ Continue</Link>
                      ) : (
                        <Link to={`/exam/fullmock/${p.year}`} className="btn btn-primary btn-sm">{submitted ? '↺ Retest' : '▶ Start'}</Link>
                      )}
                      {submitted && <Link to={`/review/fullmock/${p.year}`} className="btn btn-ghost btn-sm">Review</Link>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Topic-wise Tab — GFG style: subjects row, click → topics */}
      {tab === 'topicwise' && (
        <div>
          {topicwise.length === 0 ? <Empty msg="No topic-wise questions yet. Upload via Admin panel." /> : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              {topicwise.map(s => (
                <div key={s.subject}>
                  {/* Subject row */}
                  <div
                    className={`topic-row ${openSubjects[s.subject] ? 'open' : ''}`}
                    onClick={() => toggleSubject(s.subject)}
                    style={{ fontWeight: 600, fontSize: '14px' }}
                  >
                    <span className="chevron">▶</span>
                    <span style={{ flex: 1 }}>{s.subject}</span>
                    <span className="badge badge-blue">{s.topics.length} topics</span>
                    <span style={{ fontSize: '11px', color: 'var(--text3)' }}>
                      {s.topics.reduce((a, t) => a + t.count, 0)} questions
                    </span>
                  </div>

                  {/* Topics under subject */}
                  {openSubjects[s.subject] && (
                    <div style={{ marginLeft: '24px', borderLeft: '2px solid var(--border)', paddingLeft: '16px', marginBottom: '8px', display: 'flex', flexDirection: 'column', gap: '3px', marginTop: '3px' }}>
                      {s.topics.map(t => {
                        const routeId = `${encodeURIComponent(s.subject)}__${encodeURIComponent(t.topic)}`;
                        const examId = `topicwise-${routeId}`;
                        const ongoing = ongoingMap[examId];
                        const submitted = submittedMap[examId];
                        const ongoingAnswered = ongoing ? ongoing.questions.filter(q => q.answer).length : 0;
                        return (
                          <div key={t.topic} style={{
                            display: 'flex', alignItems: 'center', gap: '12px',
                            padding: '9px 12px', borderRadius: 'var(--radius-sm)',
                            border: '1px solid transparent', transition: 'all var(--transition)',
                          }}
                            onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg3)'; e.currentTarget.style.borderColor = 'var(--border)'; }}
                            onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.borderColor = 'transparent'; }}
                          >
                            <span style={{ flex: 1, fontSize: '13px', color: 'var(--text)' }}>{t.topic}</span>
                            <span style={{ fontSize: '11px', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>{t.count} Q</span>

                            {submitted && (
                              <div style={{ display: 'flex', gap: '8px' }}>
                                <span style={{ fontSize: '11px', color: 'var(--green)', fontFamily: 'var(--mono)' }}>✓{submitted.totalCorrect}</span>
                                <span style={{ fontSize: '11px', color: 'var(--red)', fontFamily: 'var(--mono)' }}>✗{submitted.totalWrong}</span>
                              </div>
                            )}

                            {ongoing && (
                              <span style={{ fontSize: '11px', color: 'var(--yellow)' }}>● {ongoingAnswered}/{ongoing.questions.length}</span>
                            )}

                            <div style={{ display: 'flex', gap: '4px' }}>
                              {ongoing ? (
                                <Link to={`/exam/topicwise/${routeId}`} className="btn btn-sm" style={{ background: 'var(--yellow-bg)', color: 'var(--yellow)', border: '1px solid rgba(227,179,65,0.25)', fontSize: '11px', padding: '3px 8px' }}>Continue</Link>
                              ) : (
                                <Link to={`/exam/topicwise/${routeId}`} className="btn btn-primary btn-sm" style={{ fontSize: '11px', padding: '3px 8px' }}>{submitted ? 'Retest' : 'Start'}</Link>
                              )}
                              {submitted && <Link to={`/review/topicwise/${routeId}`} className="btn btn-ghost btn-sm" style={{ fontSize: '11px', padding: '3px 8px' }}>Review</Link>}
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
