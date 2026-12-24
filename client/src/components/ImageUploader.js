import React, { useRef, useState } from 'react';
import api from '../utils/api';

/**
 * ImageUploader — uploads to Cloudinary via backend, saves URL, shows preview
 * Props:
 *   label        — string shown above (e.g. "Question Image" / "Note Image")
 *   currentUrl   — existing image URL (null if none)
 *   onSave       — called with new URL after successful upload + save
 *   onRemove     — called when user clicks ✕ (pass null URL)
 *   folder       — cloudinary subfolder (default: 'gate-platform/questions')
 */
export default function ImageUploader({ label, currentUrl, onSave, onRemove, folder = 'gate-platform/questions' }) {
  const fileRef = useRef();
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState(null); // local preview before save
  const [selectedFile, setSelectedFile] = useState(null);

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setSelectedFile(file);
    setPreview(URL.createObjectURL(file));
  };

  const handleSave = async () => {
    if (!selectedFile) return;
    try {
      setUploading(true);
      const formData = new FormData();
      formData.append('image', selectedFile);
      const res = await api.post('/api/upload/image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      onSave(res.data.url);
      setPreview(null);
      setSelectedFile(null);
      if (fileRef.current) fileRef.current.value = '';
    } catch (err) {
      alert('Upload failed: ' + (err.response?.data?.message || err.message));
    } finally {
      setUploading(false);
    }
  };

  const handleCancel = () => {
    setPreview(null);
    setSelectedFile(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleRemove = () => {
    handleCancel();
    onRemove();
  };

  // What to show in the image area
  const displayUrl = preview || currentUrl;

  return (
    <div style={{ marginTop: '10px' }}>
      {/* Label row */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
        <span style={{ fontSize: '11px', color: 'var(--text3)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
          {label}
        </span>
        {currentUrl && !preview && (
          <span className="badge badge-green" style={{ fontSize: '10px' }}>Saved</span>
        )}
        {preview && (
          <span className="badge badge-yellow" style={{ fontSize: '10px' }}>Unsaved</span>
        )}
      </div>

      {/* Image preview */}
      {displayUrl && (
        <div style={{ position: 'relative', marginBottom: '8px', display: 'inline-block' }}>
          <img
            src={displayUrl}
            alt={label}
            style={{
              maxWidth: '100%', maxHeight: '200px', borderRadius: 'var(--radius)',
              objectFit: 'contain', background: '#fff', padding: '4px',
              border: preview ? '2px solid var(--yellow)' : '1px solid var(--border2)',
              display: 'block'
            }}
          />
          {/* Remove / Cancel button */}
          <button
            onClick={preview ? handleCancel : handleRemove}
            title={preview ? 'Cancel' : 'Remove image'}
            style={{
              position: 'absolute', top: '-8px', right: '-8px',
              width: '22px', height: '22px', borderRadius: '50%',
              background: 'var(--red)', color: '#fff', fontSize: '12px',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              border: '2px solid var(--bg2)', cursor: 'pointer', fontWeight: 700,
              lineHeight: 1
            }}
          >✕</button>
        </div>
      )}

      {/* Action row */}
      <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
        {/* File picker */}
        <label style={{
          display: 'inline-flex', alignItems: 'center', gap: '5px',
          padding: '4px 10px', borderRadius: 'var(--radius-sm)',
          background: 'var(--bg3)', border: '1px solid var(--border2)',
          color: 'var(--text2)', fontSize: '12px', cursor: 'pointer',
          transition: 'all var(--transition)',
        }}
          onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--accent)'}
          onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border2)'}
        >
          🖼 {currentUrl && !preview ? 'Replace' : 'Choose image'}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            style={{ display: 'none' }}
          />
        </label>

        {/* Save button — only shown when file is selected */}
        {selectedFile && (
          <button
            onClick={handleSave}
            disabled={uploading}
            className="btn btn-sm btn-success"
            style={{ fontSize: '12px' }}
          >
            {uploading
              ? <><span className="spinner" style={{ width: 12, height: 12, borderWidth: 2 }} /> Uploading...</>
              : '💾 Save Image'
            }
          </button>
        )}
      </div>
    </div>
  );
}