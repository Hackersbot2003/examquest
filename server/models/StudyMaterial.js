const mongoose = require('mongoose');

const studyMaterialSchema = new mongoose.Schema({
  subject: { type: String, required: true, trim: true },
  topic: { type: String, required: true, trim: true },
  subtopic: { type: String, default: '', trim: true },
  title: { type: String, required: true },
  description: { type: String, default: '' },
  driveFileId: { type: String, required: true },   // Google Drive file ID
  driveViewUrl: { type: String, required: true },   // View URL (iframe embed)
  driveDownloadUrl: { type: String },               // Direct download
  fileSize: { type: String },
  pageCount: { type: Number },
  uploadedAt: { type: Date, default: Date.now }
}, { timestamps: true });

module.exports = mongoose.model('StudyMaterial', studyMaterialSchema);
