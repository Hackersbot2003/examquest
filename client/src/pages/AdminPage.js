import React, { useState, useEffect, useRef } from 'react';

import api from '../utils/api';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';

const TABS = ['questions', 'images', 'pdfs', 'manage'];

export default function AdminPage() {
  const [tab, setTab] = useState('questions');
  const [questionTab, setQuestionTab] = useState('fullmock');
  const [fullmockPapers, setFullmockPapers] = useState([]);
  const [topicPapers, setTopicPapers] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [imageUrl, setImageUrl] = useState('');

  // Question upload
  const qFileRef = useRef();

  // Image upload
  const imgFileRef = useRef();
  const [imgPreview, setImgPreview] = useState(null);

  // PDF upload
  const pdfFileRef = useRef();
  const [pdfForm, setPdfForm] = useState({ subject: '', topic: '', subtopic: '', title: '', description: '' });

  const fetchAll = async () => {
    try {
      const [fm, tw, mats] = await Promise.all([
        api.get('/api/exams/fullmock'),
        api.get('/api/exams/topicwise'),
        api.get('/api/upload/materials'),
      ]);
      setFullmockPapers(Array.isArray(fm.data) ? fm.data : []);
      setTopicPapers(Array.isArray(tw.data) ? tw.data : []);
      setMaterials(Array.isArray(mats.data?.flat) ? mats.data.flat : []);
    } catch { toast.error('Failed to load data'); }
  };

  useEffect(() => { fetchAll(); }, []);

  // ── Upload questions JSON ──────────────────────────────────
  const handleQuestionUpload = async (e) => {
    e.preventDefault();
    const file = qFileRef.current.files[0];
    if (!file) return toast.error('Select a JSON file');
    try {
      setUploading(true);
      const text = await file.text();
      const json = JSON.parse(text);
      const questions = Array.isArray(json) ? json : json?.questions;
      if (!Array.isArray(questions)) throw new Error('JSON must be an array or {"questions":[]}');
      const tagged = questions.map(q => ({ ...q, paperType: questionTab }));
      const res = await api.post('/api/questions/upload', { questions: tagged });
      toast.success(res.data.message);
      qFileRef.current.value = '';
      fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message || err.message);
    } finally { setUploading(false); }
  };

  // ── Upload image to Cloudinary ─────────────────────────────
  const handleImageUpload = async (e) => {
    e.preventDefault();
    const file = imgFileRef.current.files[0];
    if (!file) return toast.error('Select an image file');
    try {
      setUploading(true);
      const formData = new FormData();
      formData.append('image', file);
      const res = await api.post('/api/upload/image', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      setImageUrl(res.data.url);
      toast.success('Image uploaded! URL copied below.');
      imgFileRef.current.value = '';
      setImgPreview(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Image upload failed');
    } finally { setUploading(false); }
  };

  const handleImgPreview = (e) => {
    const file = e.target.files[0];
    if (file) setImgPreview(URL.createObjectURL(file));
  };

  // ── Upload PDF to Google Drive ─────────────────────────────
  const handlePdfUpload = async (e) => {
    e.preventDefault();
    const file = pdfFileRef.current.files[0];
    if (!file) return toast.error('Select a PDF file');
    if (!pdfForm.subject || !pdfForm.topic || !pdfForm.title) return toast.error('Subject, topic and title are required');
    try {
      setUploading(true);
      const formData = new FormData();
      formData.append('pdf', file);
      Object.entries(pdfForm).forEach(([k, v]) => formData.append(k, v));
      const res = await api.post('/api/upload/pdf', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('PDF uploaded to Google Drive!');
      pdfFileRef.current.value = '';
      setPdfForm({ subject: '', topic: '', subtopic: '', title: '', description: '' });
      fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'PDF upload failed');
    } finally { setUploading(false); }
  };

  const deleteYear = async (year) => {
    if (!window.confirm(`Delete GATE ${year}?`)) return;
    await api.delete(`/api/questions/fullmock/${year}`).then(r => { toast.success(r.data.message); fetchAll(); }).catch(() => toast.error('Failed'));
  };
  const deleteSubject = async (subject) => {
    if (!window.confirm(`Delete all topic-wise questions for "${subject}"?`)) return;
    await api.delete(`/api/questions/subject/${encodeURIComponent(subject)}`).then(r => { toast.success(r.data.message); fetchAll(); }).catch(() => toast.error('Failed'));
  };
  const deleteTopic = async (subject, topic) => {
    if (!window.confirm(`Delete topic "${topic}"?`)) return;
    await api.delete(`/api/questions/topicwise/${encodeURIComponent(subject)}/${encodeURIComponent(topic)}`).then(r => { toast.success(r.data.message); fetchAll(); }).catch(() => toast.error('Failed'));
  };
  const deleteMaterial = async (id) => {
    if (!window.confirm('Delete this study material?')) return;
    await api.delete(`/api/upload/materials/${id}`).then(() => { toast.success('Deleted'); fetchAll(); }).catch(() => toast.error('Failed'));
  };

  const tabLabels = { questions: 'Questions JSON', images: 'Question Images', pdfs: 'Study PDFs', manage: 'Manage' };

  return (
    <div className="page fade-in">
      <div style={{ marginBottom: '24px' }}>
        <div className="section-eyebrow">Administration</div>
        <h1 className="section-title">Admin Panel</h1>
      </div>

      {/* Main tabs */}
      <div style={{ display: 'flex', gap: '4px', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '3px', width: 'fit-content', marginBottom: '24px' }}>
        {TABS.map(t => (
          <button key={t} onClick={() => setTab(t)} style={{
            padding: '6px 16px', borderRadius: 'calc(var(--radius) - 2px)',
            background: tab === t ? 'var(--bg4)' : 'transparent',
            color: tab === t ? 'var(--text)' : 'var(--text2)',
            fontSize: '13px', fontWeight: tab === t ? 600 : 400,
            border: tab === t ? '1px solid var(--border2)' : '1px solid transparent',
          }}>{tabLabels[t]}</button>
        ))}
      </div>

      {/* ── Questions JSON tab ── */}
      {tab === 'questions' && (
        <div style={{ maxWidth: '640px' }}>
          <div style={{ display: 'flex', gap: '4px', marginBottom: '20px', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: '3px', width: 'fit-content' }}>
            {[['fullmock', 'Full Mock Paper'], ['topicwise', 'Topic-wise']].map(([k, l]) => (
              <button key={k} onClick={() => setQuestionTab(k)} style={{
                padding: '5px 14px', borderRadius: '4px', fontSize: '12px',
                background: questionTab === k ? 'var(--bg5)' : 'transparent',
                color: questionTab === k ? 'var(--text)' : 'var(--text2)',
                border: questionTab === k ? '1px solid var(--border2)' : '1px solid transparent',
              }}>{l}</button>
            ))}
          </div>

          <form onSubmit={handleQuestionUpload} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ border: '2px dashed var(--border2)', borderRadius: 'var(--radius-lg)', padding: '28px', textAlign: 'center' }}>
              <div style={{ fontSize: '24px', marginBottom: '8px' }}>📂</div>
              <div style={{ fontSize: '13px', color: 'var(--text2)', marginBottom: '12px' }}>
                Upload {questionTab === 'fullmock' ? 'full year paper' : 'topic-wise questions'} JSON
              </div>
              <input ref={qFileRef} type="file" accept=".json" style={{ width: 'auto', fontSize: '12px' }} />
            </div>
            <button type="submit" className="btn btn-primary" disabled={uploading} style={{ width: 'fit-content' }}>
              {uploading ? <><span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} /> Uploading...</> : '⬆ Upload JSON'}
            </button>
          </form>

          <div style={{ marginTop: '20px', padding: '14px', background: 'var(--bg3)', borderRadius: 'var(--radius)', border: '1px solid var(--border)' }}>
            <div style={{ fontSize: '11px', color: 'var(--text3)', marginBottom: '8px', fontFamily: 'var(--mono)' }}>JSON FORMAT</div>
            <pre style={{ fontFamily: 'var(--mono)', fontSize: '11px', color: 'var(--text2)', lineHeight: 1.7, overflowX: 'auto', whiteSpace: 'pre-wrap' }}>
{`[{ "subject":"OS", "topic":"CPU Scheduling",
  "year":2023, "type":"MCQ",
  "question":"Which algo causes starvation?",
  "image":"https://i.imgur.com/abc.png",
  "options":["A.FCFS","B.SJF","C.Priority","D.RR"],
  "correct":"C", "marks":1, "negative":0.33, "order":1
}]`}
            </pre>
          </div>
        </div>
      )}

      {/* ── Image upload tab ── */}
      {tab === 'images' && (
        <div style={{ maxWidth: '560px' }}>
          <p style={{ fontSize: '13px', color: 'var(--text2)', marginBottom: '20px', lineHeight: 1.7 }}>
            Upload question images to Cloudinary. The URL you get goes into the <code style={{ fontFamily: 'var(--mono)', background: 'var(--bg3)', padding: '1px 5px', borderRadius: 4 }}>"image"</code> field in your question JSON.
          </p>

          <form onSubmit={handleImageUpload} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ border: '2px dashed var(--border2)', borderRadius: 'var(--radius-lg)', padding: '24px', textAlign: 'center' }}>
              {imgPreview ? (
                <img src={imgPreview} alt="preview" style={{ maxHeight: '200px', maxWidth: '100%', borderRadius: 'var(--radius)', marginBottom: '12px', objectFit: 'contain' }} />
              ) : (
                <div style={{ fontSize: '32px', marginBottom: '8px' }}>🖼</div>
              )}
              <div style={{ fontSize: '13px', color: 'var(--text2)', marginBottom: '10px' }}>PNG, JPG, SVG — max 5MB</div>
              <input ref={imgFileRef} type="file" accept="image/*" onChange={handleImgPreview} style={{ width: 'auto', fontSize: '12px' }} />
            </div>
            <button type="submit" className="btn btn-primary" disabled={uploading} style={{ width: 'fit-content' }}>
              {uploading ? <><span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} /> Uploading to Cloudinary...</> : '⬆ Upload Image'}
            </button>
          </form>

          {imageUrl && (
            <div style={{ marginTop: '20px', padding: '14px', background: 'var(--bg3)', borderRadius: 'var(--radius)', border: '1px solid rgba(63,185,80,0.3)' }}>
              <div style={{ fontSize: '11px', color: 'var(--green)', marginBottom: '8px', fontWeight: 600 }}>✓ UPLOADED — Copy this URL into your JSON</div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <code style={{ fontFamily: 'var(--mono)', fontSize: '11px', color: 'var(--accent2)', flex: 1, wordBreak: 'break-all', lineHeight: 1.6 }}>{imageUrl}</code>
                <button className="btn btn-ghost btn-sm" onClick={() => { navigator.clipboard.writeText(imageUrl); toast.success('Copied!'); }}>Copy</button>
              </div>
              <div style={{ marginTop: '10px' }}>
                <img src={imageUrl} alt="uploaded" style={{ maxHeight: '120px', maxWidth: '100%', borderRadius: 'var(--radius-sm)', objectFit: 'contain', background: '#fff', padding: '4px' }} />
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── PDF Upload tab ── */}
      {tab === 'pdfs' && (
        <div style={{ maxWidth: '560px' }}>
          <p style={{ fontSize: '13px', color: 'var(--text2)', marginBottom: '20px', lineHeight: 1.7 }}>
            Upload study material PDFs to Google Drive. They'll be available in the <strong>Study</strong> section organised by subject → topic → subtopic.
          </p>

          <form onSubmit={handlePdfUpload} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label style={{ fontSize: '11px', color: 'var(--text3)', display: 'block', marginBottom: '5px' }}>SUBJECT *</label>
                <input value={pdfForm.subject} onChange={e => setPdfForm(p => ({ ...p, subject: e.target.value }))} placeholder="e.g. Operating Systems" />
              </div>
              <div>
                <label style={{ fontSize: '11px', color: 'var(--text3)', display: 'block', marginBottom: '5px' }}>TOPIC *</label>
                <input value={pdfForm.topic} onChange={e => setPdfForm(p => ({ ...p, topic: e.target.value }))} placeholder="e.g. CPU Scheduling" />
              </div>
              <div>
                <label style={{ fontSize: '11px', color: 'var(--text3)', display: 'block', marginBottom: '5px' }}>SUBTOPIC (optional)</label>
                <input value={pdfForm.subtopic} onChange={e => setPdfForm(p => ({ ...p, subtopic: e.target.value }))} placeholder="e.g. Round Robin" />
              </div>
              <div>
                <label style={{ fontSize: '11px', color: 'var(--text3)', display: 'block', marginBottom: '5px' }}>TITLE *</label>
                <input value={pdfForm.title} onChange={e => setPdfForm(p => ({ ...p, title: e.target.value }))} placeholder="e.g. Notes — NPTEL" />
              </div>
            </div>
            <div>
              <label style={{ fontSize: '11px', color: 'var(--text3)', display: 'block', marginBottom: '5px' }}>DESCRIPTION (optional)</label>
              <input value={pdfForm.description} onChange={e => setPdfForm(p => ({ ...p, description: e.target.value }))} placeholder="Short description..." />
            </div>

            <div style={{ border: '2px dashed var(--border2)', borderRadius: 'var(--radius-lg)', padding: '24px', textAlign: 'center' }}>
              <div style={{ fontSize: '28px', marginBottom: '8px' }}>📄</div>
              <div style={{ fontSize: '13px', color: 'var(--text2)', marginBottom: '10px' }}>PDF — max 50MB</div>
              <input ref={pdfFileRef} type="file" accept=".pdf" style={{ width: 'auto', fontSize: '12px' }} />
            </div>

            <button type="submit" className="btn btn-primary" disabled={uploading} style={{ width: 'fit-content' }}>
              {uploading ? <><span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} /> Uploading to Drive...</> : '⬆ Upload PDF to Drive'}
            </button>
          </form>
        </div>
      )}

      {/* ── Manage tab ── */}
      {tab === 'manage' && (
        <div>
          {/* Full mock papers */}
          <div style={{ marginBottom: '28px' }}>
            <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text2)', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              Full Mock Papers <span className="badge badge-blue">{fullmockPapers.length}</span>
            </div>
            {fullmockPapers.length === 0 ? <Empty msg="No full mock papers" /> : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {fullmockPapers.map(p => (
                  <div key={p.year} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 14px', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius)' }}>
                    <span style={{ fontFamily: 'var(--mono)', fontWeight: 700, color: 'var(--accent2)', minWidth: '50px' }}>{p.year}</span>
                    <span className="badge badge-blue">{p.count} Q</span>
                    <div style={{ flex: 1 }} />
                    <button className="btn btn-danger btn-sm" onClick={() => deleteYear(p.year)}>Delete</button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Topic-wise */}
          <div style={{ marginBottom: '28px' }}>
            <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text2)', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              Topic-wise Questions <span className="badge badge-purple">{topicPapers.length} subjects</span>
            </div>
            {topicPapers.length === 0 ? <Empty msg="No topic-wise questions" /> : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {topicPapers.map(s => (
                  <div key={s.subject} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', overflow: 'hidden' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 14px', borderBottom: '1px solid var(--border)' }}>
                      <span style={{ fontWeight: 600, flex: 1, fontSize: '13px' }}>{s.subject}</span>
                      <button className="btn btn-danger btn-sm" onClick={() => deleteSubject(s.subject)}>Delete All</button>
                    </div>
                    <div style={{ padding: '6px 8px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      {s.topics.map(t => (
                        <div key={t.topic} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '6px 8px', borderRadius: 'var(--radius-sm)' }}>
                          <span style={{ flex: 1, fontSize: '12px', color: 'var(--text2)' }}>{t.topic}</span>
                          <span className="badge badge-purple" style={{ fontSize: '10px' }}>{t.count} Q</span>
                          <button className="btn btn-danger btn-sm" style={{ fontSize: '11px', padding: '2px 7px' }} onClick={() => deleteTopic(s.subject, t.topic)}>Delete</button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Study materials */}
          <div>
            <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text2)', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              Study Materials <span className="badge badge-green">{materials.length}</span>
            </div>
            {materials.length === 0 ? <Empty msg="No study materials uploaded" /> : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {materials.map(m => (
                  <div key={m._id} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 14px', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius)' }}>
                    <span style={{ fontSize: '16px' }}>📄</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '13px', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.title}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text3)' }}>{m.subject} › {m.topic}{m.subtopic ? ` › ${m.subtopic}` : ''} {m.fileSize ? `· ${m.fileSize}` : ''}</div>
                    </div>
                    <a href={m.driveViewUrl} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm" style={{ fontSize: '11px' }}>Open</a>
                    <button className="btn btn-danger btn-sm" style={{ fontSize: '11px' }} onClick={() => deleteMaterial(m._id)}>Delete</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Empty({ msg }) {
  return <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text3)', fontSize: '12px', border: '1px dashed var(--border2)', borderRadius: 'var(--radius)', marginBottom: '8px' }}>{msg}</div>;
}
