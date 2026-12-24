import React, { useState, useEffect } from 'react';
import api from '../utils/api';
import toast from 'react-hot-toast';

export default function StudyPage() {
  const [data, setData] = useState({ grouped: {}, flat: [] });
  const [loading, setLoading] = useState(true);
  const [openSubjects, setOpenSubjects] = useState({});
  const [openTopics, setOpenTopics] = useState({});
  const [selected, setSelected] = useState(null); // currently open PDF
  const [search, setSearch] = useState('');

  useEffect(() => {
    api.get('/api/upload/materials')
      .then(res => {
        const grouped = res.data?.grouped && typeof res.data.grouped === 'object' && !Array.isArray(res.data.grouped)
          ? res.data.grouped : {};
        const flat = Array.isArray(res.data?.flat) ? res.data.flat : [];
        setData({ grouped, flat });
        // Open first subject by default
        const firstSub = Object.keys(grouped)[0];
        if (firstSub) setOpenSubjects({ [firstSub]: true });
      })
      .catch(() => toast.error('Failed to load study materials'))
      .finally(() => setLoading(false));
  }, []);

  const toggleSubject = (s) => setOpenSubjects(p => ({ ...p, [s]: !p[s] }));
  const toggleTopic = (key) => setOpenTopics(p => ({ ...p, [key]: !p[key] }));

  // Filter by search
  const filtered = search.trim()
    ? data.flat.filter(m =>
        m.title.toLowerCase().includes(search.toLowerCase()) ||
        m.subject.toLowerCase().includes(search.toLowerCase()) ||
        m.topic.toLowerCase().includes(search.toLowerCase()) ||
        m.subtopic.toLowerCase().includes(search.toLowerCase())
      )
    : null;

  if (loading) return (
    <div className="page" style={{ display: 'flex', justifyContent: 'center', paddingTop: '80px' }}>
      <div className="spinner" />
    </div>
  );

  const hasData = Object.keys(data.grouped).length > 0;

  return (
    <div style={{ display: 'flex', height: 'calc(100vh - 52px)', overflow: 'hidden' }}>
      {/* ── Left Sidebar: Tree ── */}
      <div style={{
        width: '300px', flexShrink: 0, background: 'var(--bg2)',
        borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column',
        overflow: 'hidden',
      }}>
        {/* Header */}
        <div style={{ padding: '16px', borderBottom: '1px solid var(--border)' }}>
          <div className="section-eyebrow">Study Material</div>
          <div style={{ fontSize: '15px', fontWeight: 600, marginBottom: '10px' }}>Library</div>
          <input
            value={search}
            onChange={e => { setSearch(e.target.value); }}
            placeholder="Search materials..."
            style={{ fontSize: '12px', padding: '6px 10px' }}
          />
        </div>

        {/* Tree */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '8px' }}>
          {!hasData ? (
            <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text3)', fontSize: '13px' }}>
              No materials uploaded yet
            </div>
          ) : search.trim() ? (
            // Search results
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              {filtered.length === 0 ? (
                <p style={{ fontSize: '12px', color: 'var(--text3)', padding: '12px 8px' }}>No results</p>
              ) : filtered.map(m => (
                <MaterialRow key={m._id} m={m} selected={selected} onSelect={setSelected} />
              ))}
            </div>
          ) : (
            // Normal tree
            Object.entries(data.grouped).map(([subject, topics]) => (
              <div key={subject}>
                {/* Subject */}
                <div
                  className={`topic-row ${openSubjects[subject] ? 'open' : ''}`}
                  onClick={() => toggleSubject(subject)}
                  style={{ fontWeight: 600 }}
                >
                  <span className="chevron">▶</span>
                  <span style={{ flex: 1, fontSize: '13px' }}>{subject}</span>
                  <span className="badge badge-blue" style={{ fontSize: '10px' }}>
                    {Object.values(topics).flatMap(t => Object.values(t)).flat().length}
                  </span>
                </div>

                {openSubjects[subject] && Object.entries(topics).map(([topic, subtopics]) => {
                  const topicKey = `${subject}::${topic}`;
                  const allMats = Object.values(subtopics).flat();
                  const hasSubtopics = !(Object.keys(subtopics).length === 1 && Object.keys(subtopics)[0] === '__none__');

                  return (
                    <div key={topic} style={{ marginLeft: '14px', borderLeft: '1px solid var(--border)', paddingLeft: '10px' }}>
                      {/* Topic row */}
                      <div
                        className={`topic-row ${openTopics[topicKey] ? 'open' : ''}`}
                        onClick={() => toggleTopic(topicKey)}
                        style={{ fontSize: '13px' }}
                      >
                        {hasSubtopics && <span className="chevron">▶</span>}
                        <span style={{ flex: 1 }}>{topic}</span>
                        <span style={{ fontSize: '10px', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>{allMats.length}</span>
                      </div>

                      {(openTopics[topicKey] || !hasSubtopics) && (
                        <div style={{ marginLeft: hasSubtopics ? '14px' : '4px', borderLeft: hasSubtopics ? '1px solid var(--border)' : 'none', paddingLeft: hasSubtopics ? '10px' : '0' }}>
                          {hasSubtopics
                            ? Object.entries(subtopics).filter(([k]) => k !== '__none__').map(([subtopic, mats]) => (
                                <div key={subtopic}>
                                  <div style={{ fontSize: '11px', color: 'var(--text3)', padding: '4px 8px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{subtopic}</div>
                                  {mats.map(m => <MaterialRow key={m._id} m={m} selected={selected} onSelect={setSelected} />)}
                                  {subtopics['__none__']?.map(m => <MaterialRow key={m._id} m={m} selected={selected} onSelect={setSelected} />)}
                                </div>
                              ))
                            : allMats.map(m => <MaterialRow key={m._id} m={m} selected={selected} onSelect={setSelected} />)
                          }
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>
      </div>

      {/* ── Right Panel: PDF Viewer ── */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: 'var(--bg)' }}>
        {selected ? (
          <>
            {/* PDF Header */}
            <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border)', background: 'var(--bg2)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
              <div>
                <div style={{ fontSize: '11px', color: 'var(--text3)', marginBottom: '2px' }}>
                  {selected.subject} › {selected.topic}{selected.subtopic ? ` › ${selected.subtopic}` : ''}
                </div>
                <div style={{ fontWeight: 600, fontSize: '14px' }}>{selected.title}</div>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                {selected.fileSize && <span style={{ fontSize: '11px', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>{selected.fileSize}</span>}
                <a href={selected.driveDownloadUrl} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">⬇ Download</a>
                <a href={`https://drive.google.com/file/d/${selected.driveFileId}/view`} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">↗ Open in Drive</a>
                <button className="btn btn-ghost btn-sm" onClick={() => setSelected(null)}>✕</button>
              </div>
            </div>

            {/* PDF iframe */}
            <div style={{ flex: 1, overflow: 'hidden', padding: '0' }}>
              <iframe
                src={selected.driveViewUrl}
                title={selected.title}
                style={{ width: '100%', height: '100%', border: 'none' }}
                allow="autoplay"
              />
            </div>
          </>
        ) : (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px', color: 'var(--text3)' }}>
            <div style={{ fontSize: '40px', opacity: 0.4 }}>📄</div>
            <div style={{ fontSize: '14px' }}>Select a material from the left panel to read</div>
            <div style={{ fontSize: '12px', opacity: 0.6 }}>PDFs open directly in the app</div>
          </div>
        )}
      </div>
    </div>
  );
}

function MaterialRow({ m, selected, onSelect }) {
  const isActive = selected?._id === m._id;
  return (
    <div
      onClick={() => onSelect(m)}
      style={{
        padding: '7px 10px', borderRadius: 'var(--radius-sm)', cursor: 'pointer',
        background: isActive ? 'var(--accent-dim)' : 'transparent',
        border: `1px solid ${isActive ? 'rgba(47,129,247,0.3)' : 'transparent'}`,
        transition: 'all var(--transition)',
        display: 'flex', alignItems: 'center', gap: '7px',
      }}
      onMouseEnter={e => { if (!isActive) e.currentTarget.style.background = 'var(--bg3)'; }}
      onMouseLeave={e => { if (!isActive) e.currentTarget.style.background = 'transparent'; }}
    >
      <span style={{ fontSize: '13px', flexShrink: 0 }}>📄</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: '12px', color: isActive ? 'var(--accent2)' : 'var(--text)', fontWeight: isActive ? 600 : 400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.title}</div>
        {m.fileSize && <div style={{ fontSize: '10px', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>{m.fileSize}</div>}
      </div>
    </div>
  );
}
