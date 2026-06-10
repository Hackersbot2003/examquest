const express = require('express');
const router = express.Router();
const multer = require('multer');
const { Readable, PassThrough } = require('stream');
const cloudinary = require('../config/cloudinary');
const StudyMaterial = require('../models/StudyMaterial');
const authMiddleware = require('../middleware/auth');
const { google } = require('googleapis');

const storage = multer.memoryStorage();
const upload = multer({ storage, limits: { fileSize: 50 * 1024 * 1024 } });

// ─── OAuth2 Drive client (uses your personal Google account) ──────────
function getOAuthDrive() {
  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_OAUTH_CLIENT_ID,
    process.env.GOOGLE_OAUTH_CLIENT_SECRET,
    process.env.GOOGLE_OAUTH_REDIRECT_URI
  );
  oauth2Client.setCredentials({
    refresh_token: process.env.GOOGLE_OAUTH_REFRESH_TOKEN,
  });
  return google.drive({ version: 'v3', auth: oauth2Client });
}

// ─── OAuth setup routes (run once to get refresh token) ───────────────

// Step 1: Visit /api/upload/oauth/start in browser to get auth URL
router.get('/oauth/start', (req, res) => {
  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_OAUTH_CLIENT_ID,
    process.env.GOOGLE_OAUTH_CLIENT_SECRET,
    process.env.GOOGLE_OAUTH_REDIRECT_URI
  );
  const url = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: ['https://www.googleapis.com/auth/drive'],
  });
  res.send(`
    <h2>Step 1: Authorize Google Drive</h2>
    <p>Click the link below and sign in with your Google account:</p>
    <a href="${url}" style="font-size:18px;color:blue">${url}</a>
    <p>After authorizing, you will be redirected back and shown your refresh token.</p>
  `);
});

// Step 2: Google redirects here with a code — exchange it for refresh token
router.get('/oauth/callback', async (req, res) => {
  const { code } = req.query;
  if (!code) return res.status(400).send('No code received');
  try {
    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_OAUTH_CLIENT_ID,
      process.env.GOOGLE_OAUTH_CLIENT_SECRET,
      process.env.GOOGLE_OAUTH_REDIRECT_URI
    );
    const { tokens } = await oauth2Client.getToken(code);
    res.send(`
      <h2>✅ Success! Copy your refresh token below</h2>
      <p>Add this to your <code>server/.env</code>:</p>
      <pre style="background:#f0f0f0;padding:16px;border-radius:8px;word-break:break-all">GOOGLE_OAUTH_REFRESH_TOKEN=${tokens.refresh_token}</pre>
      <p style="color:red"><strong>Restart the server after adding it.</strong></p>
    `);
  } catch (err) {
    res.status(500).send('Error getting token: ' + err.message);
  }
});

// ─── Upload image to Cloudinary ───────────────────────────────────────
router.post('/image', authMiddleware, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No file provided' });
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: 'gate-platform/questions', resource_type: 'image' },
        (error, result) => { if (error) reject(error); else resolve(result); }
      );
      Readable.from(req.file.buffer).pipe(stream);
    });
    res.json({ url: result.secure_url, publicId: result.public_id });
  } catch (err) {
    console.error('Cloudinary error:', err);
    res.status(500).json({ message: 'Image upload failed: ' + err.message });
  }
});

// ─── Upload PDF to Google Drive (OAuth — your personal account) ───────
router.post('/pdf', authMiddleware, upload.single('pdf'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No file provided' });
    const { subject, topic, subtopic, title, description } = req.body;
    if (!subject || !topic || !title)
      return res.status(400).json({ message: 'subject, topic, title required' });

    if (!process.env.GOOGLE_OAUTH_REFRESH_TOKEN) {
      return res.status(500).json({
        message: 'Google Drive not configured. Visit http://localhost:5000/api/upload/oauth/start to set up.'
      });
    }

    const drive = getOAuthDrive();
    const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID || null;

    const bufferStream = new PassThrough();
    bufferStream.end(req.file.buffer);

    const fileName = `${subject} - ${topic}${subtopic ? ' - ' + subtopic : ''} - ${title}.pdf`;

    const driveRes = await drive.files.create({
      fields: 'id, name, size, webViewLink, webContentLink',
      requestBody: {
        name: fileName,
        mimeType: 'application/pdf',
        ...(folderId ? { parents: [folderId] } : {}),
      },
      media: { mimeType: 'application/pdf', body: bufferStream },
    });

    const fileId = driveRes.data.id;

    // Make file publicly readable
    await drive.permissions.create({
      fileId,
      requestBody: { role: 'reader', type: 'anyone' },
    });

    const driveViewUrl = `https://drive.google.com/file/d/${fileId}/preview`;
    const driveDownloadUrl = `https://drive.google.com/uc?export=download&id=${fileId}`;

    const material = new StudyMaterial({
      subject, topic,
      subtopic: subtopic || '',
      title,
      description: description || '',
      driveFileId: fileId,
      driveViewUrl,
      driveDownloadUrl,
      fileSize: req.file.size ? `${(req.file.size / 1024 / 1024).toFixed(1)} MB` : '',
    });
    await material.save();

    res.json({ message: 'PDF uploaded successfully', material });
  } catch (err) {
    console.error('Drive error:', err.message || err);
    res.status(500).json({ message: 'PDF upload failed: ' + (err.message || err) });
  }
});

// ─── Get all study materials ──────────────────────────────────────────
router.get('/materials', async (req, res) => {
  try {
    const all = await StudyMaterial.find().sort({ subject: 1, topic: 1, subtopic: 1, title: 1 });
    const grouped = {};
    all.forEach(m => {
      if (!grouped[m.subject]) grouped[m.subject] = {};
      if (!grouped[m.subject][m.topic]) grouped[m.subject][m.topic] = {};
      const subKey = m.subtopic || '__none__';
      if (!grouped[m.subject][m.topic][subKey]) grouped[m.subject][m.topic][subKey] = [];
      grouped[m.subject][m.topic][subKey].push(m);
    });
    res.json({ grouped, flat: all });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ─── Delete a study material ──────────────────────────────────────────
router.delete('/materials/:id', authMiddleware, async (req, res) => {
  try {
    const mat = await StudyMaterial.findByIdAndDelete(req.params.id);
    if (!mat) return res.status(404).json({ message: 'Not found' });
    try {
      const drive = getOAuthDrive();
      await drive.files.delete({ fileId: mat.driveFileId });
    } catch {}
    res.json({ message: 'Deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;