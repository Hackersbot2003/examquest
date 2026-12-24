import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, RadarChart, Radar, PolarGrid, PolarAngleAxis
} from 'recharts';

const COLORS = ['#3b82f6', '#22c55e', '#ef4444', '#f59e0b', '#a855f7', '#06b6d4', '#f97316'];

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeSubject, setActiveSubject] = useState(null);

  useEffect(() => {
    api.get('/api/analytics/dashboard')
      .then(res => {
        const dashboard = res.data && typeof res.data === 'object' ? res.data : {};
        dashboard.subjects = Array.isArray(dashboard.subjects)
          ? dashboard.subjects.map(subject => ({ ...subject, topics: Array.isArray(subject?.topics) ? subject.topics : [] }))
          : [];
        dashboard.years = Array.isArray(dashboard.years) ? dashboard.years : [];
        setData(dashboard);
        if (dashboard.subjects.length) setActiveSubject(dashboard.subjects[0].subject);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="page" style={{ display: 'flex', justifyContent: 'center', paddingTop: '80px' }}>
      <div className="spinner" />
    </div>
  );

  const hasData = data && (data.overall?.totalAttempted > 0);

  return (
    <div className="page fade-in">
      <div style={{ marginBottom: '28px' }}>
        <div style={{ fontFamily: 'var(--mono)', fontSize: '12px', color: 'var(--text3)', marginBottom: '4px' }}>OVERVIEW</div>
        <h1 className="text-2xl font-600">Dashboard</h1>
      </div>

      {!hasData ? (
        <EmptyDashboard />
      ) : (
        <>
          {/* Overall stats */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '14px', marginBottom: '32px' }}>
            <StatCard label="Total Attempted" value={data.overall.totalAttempted} color="var(--accent2)" icon="📝" />
            <StatCard label="Correct" value={data.overall.totalCorrect} color="var(--green)" icon="✓" />
            <StatCard label="Wrong" value={data.overall.totalWrong} color="var(--red)" icon="✗" />
            <StatCard label="Unattempted" value={data.overall.totalUnattempted} color="var(--text2)" icon="—" />
            <StatCard
              label="Accuracy"
              value={data.overall.totalAttempted > 0
                ? `${Math.round((data.overall.totalCorrect / data.overall.totalAttempted) * 100)}%`
                : '0%'}
              color="var(--yellow)"
              icon="🎯"
            />
          </div>

          {/* Subject-wise performance radar */}
          {data.subjects?.length >= 3 && (
            <div className="card" style={{ marginBottom: '24px' }}>
              <h2 style={{ fontSize: '15px', fontWeight: 600, marginBottom: '20px' }}>Subject-wise Accuracy</h2>
              <ResponsiveContainer width="100%" height={280}>
                <RadarChart data={data.subjects.map(s => ({
                  subject: s.subject.length > 10 ? s.subject.slice(0, 10) + '…' : s.subject,
                  accuracy: s.attempted > 0 ? Math.round((s.correct / s.attempted) * 100) : 0
                }))}>
                  <PolarGrid stroke="var(--border)" />
                  <PolarAngleAxis dataKey="subject" tick={{ fill: 'var(--text2)', fontSize: 12 }} />
                  <Radar dataKey="accuracy" stroke="var(--accent)" fill="var(--accent)" fillOpacity={0.15} strokeWidth={2} />
                  <Tooltip
                    contentStyle={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 13 }}
                    formatter={(v) => [`${v}%`, 'Accuracy']}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Subject bars + topic breakdown */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '24px' }}>
            {/* Subject bar chart */}
            <div className="card">
              <h2 style={{ fontSize: '15px', fontWeight: 600, marginBottom: '20px' }}>Questions by Subject</h2>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={data.subjects.map(s => ({
                  name: s.subject.length > 8 ? s.subject.slice(0, 8) + '…' : s.subject,
                  Correct: s.correct, Wrong: s.wrong, Skipped: s.unattempted
                }))} barCategoryGap="30%">
                  <XAxis dataKey="name" tick={{ fill: 'var(--text2)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'var(--text3)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 13 }} />
                  <Bar dataKey="Correct" fill="var(--green)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Wrong" fill="var(--red)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Skipped" fill="var(--bg4)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Overall pie */}
            <div className="card">
              <h2 style={{ fontSize: '15px', fontWeight: 600, marginBottom: '20px' }}>Overall Breakdown</h2>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={[
                      { name: 'Correct', value: data.overall.totalCorrect },
                      { name: 'Wrong', value: data.overall.totalWrong },
                      { name: 'Unattempted', value: data.overall.totalUnattempted }
                    ]}
                    cx="50%" cy="50%" innerRadius={55} outerRadius={85}
                    paddingAngle={3} dataKey="value"
                  >
                    <Cell fill="var(--green)" />
                    <Cell fill="var(--red)" />
                    <Cell fill="var(--bg4)" />
                  </Pie>
                  <Tooltip contentStyle={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 13 }} />
                  <Legend iconType="circle" iconSize={10} wrapperStyle={{ fontSize: 13, color: 'var(--text2)' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Topic-wise breakdown */}
          {data.subjects?.length > 0 && (
            <div className="card" style={{ marginBottom: '24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                <h2 style={{ fontSize: '15px', fontWeight: 600 }}>Topic-wise Breakdown</h2>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {data.subjects.map((s, i) => (
                    <button key={s.subject} onClick={() => setActiveSubject(s.subject)} style={{
                      padding: '5px 12px', borderRadius: '20px', fontSize: '12px', fontWeight: 500, cursor: 'pointer',
                      background: activeSubject === s.subject ? COLORS[i % COLORS.length] + '30' : 'var(--bg3)',
                      color: activeSubject === s.subject ? COLORS[i % COLORS.length] : 'var(--text2)',
                      border: `1px solid ${activeSubject === s.subject ? COLORS[i % COLORS.length] + '60' : 'var(--border)'}`,
                      transition: 'all 0.15s'
                    }}>{s.subject}</button>
                  ))}
                </div>
              </div>
              {(() => {
                const subj = data.subjects.find(s => s.subject === activeSubject);
                if (!subj) return null;
                return (
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={subj.topics.map(t => ({
                      name: t.topic.length > 12 ? t.topic.slice(0, 12) + '…' : t.topic,
                      Correct: t.correct, Wrong: t.wrong, Skipped: t.unattempted
                    }))} barCategoryGap="25%">
                      <XAxis dataKey="name" tick={{ fill: 'var(--text2)', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: 'var(--text3)', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 13 }} />
                      <Bar dataKey="Correct" fill="var(--green)" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Wrong" fill="var(--red)" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Skipped" fill="var(--bg4)" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                );
              })()}
            </div>
          )}

          {/* Year-wise performance */}
          {data.years?.length > 0 && (
            <div className="card" style={{ marginBottom: '24px' }}>
              <h2 style={{ fontSize: '15px', fontWeight: 600, marginBottom: '20px' }}>Year-wise Performance</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {data.years.map(y => {
                  const accuracy = y.attempted > 0 ? Math.round((y.correct / y.attempted) * 100) : 0;
                  return (
                    <div key={y.year} style={{
                      display: 'flex', alignItems: 'center', gap: '16px',
                      padding: '14px 16px', background: 'var(--bg3)', borderRadius: '10px', border: '1px solid var(--border)'
                    }}>
                      <span style={{ fontFamily: 'var(--mono)', fontWeight: 700, fontSize: '16px', color: 'var(--accent2)', minWidth: '50px' }}>{y.year}</span>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '12px', color: 'var(--text2)' }}>
                          <span>{y.correct} correct / {y.attempted} attempted</span>
                          <span style={{ color: accuracy >= 70 ? 'var(--green)' : accuracy >= 50 ? 'var(--yellow)' : 'var(--red)', fontWeight: 600 }}>{accuracy}%</span>
                        </div>
                        <div style={{ height: '6px', background: 'var(--bg4)', borderRadius: '3px', overflow: 'hidden' }}>
                          <div style={{
                            height: '100%', borderRadius: '3px',
                            width: `${accuracy}%`,
                            background: accuracy >= 70 ? 'var(--green)' : accuracy >= 50 ? 'var(--yellow)' : 'var(--red)',
                            transition: 'width 0.5s ease'
                          }} />
                        </div>
                      </div>
                      <div style={{ textAlign: 'right', minWidth: '60px' }}>
                        <div style={{ fontSize: '11px', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>BEST SCORE</div>
                        <div style={{ fontFamily: 'var(--mono)', fontWeight: 700, color: 'var(--yellow)', fontSize: '15px' }}>{y.score}</div>
                      </div>
                      <Link to={`/review/fullmock/${y.year}`} className="btn btn-ghost btn-sm" style={{ fontSize: '12px' }}>Review</Link>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function StatCard({ label, value, color, icon }) {
  return (
    <div className="card" style={{ padding: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
        <span style={{ fontSize: '20px' }}>{icon}</span>
      </div>
      <div style={{ fontFamily: 'var(--mono)', fontWeight: 700, fontSize: '26px', color }}>{value}</div>
      <div style={{ fontSize: '12px', color: 'var(--text3)', marginTop: '4px' }}>{label}</div>
    </div>
  );
}

function EmptyDashboard() {
  return (
    <div style={{ textAlign: 'center', padding: '80px 20px' }}>
      <div style={{ fontSize: '48px', marginBottom: '16px' }}>📊</div>
      <h2 style={{ fontSize: '20px', fontWeight: 600, marginBottom: '8px' }}>No data yet</h2>
      <p style={{ color: 'var(--text2)', fontSize: '14px', marginBottom: '24px' }}>
        Complete an exam to see your analytics here.
      </p>
      <Link to="/exams" className="btn btn-primary">Browse Exams →</Link>
    </div>
  );
}
