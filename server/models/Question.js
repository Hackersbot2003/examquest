const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema({
  subject: { type: String, required: true, trim: true },
  topic: { type: String, required: true, trim: true },
  year: { type: Number },
  paperType: { type: String, enum: ['fullmock', 'topicwise'], required: true },
  type: { type: String, enum: ['MCQ', 'NAT'], required: true },
  question: { type: String, required: true },
  image: { type: String, default: "null" },   // ← image URL (optional)
  options: [String],
  correct: { type: String, required: true },
  marks: { type: Number, default: 1 },
  negative: { type: Number, default: 0.33 },
  order: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('Question', questionSchema);
