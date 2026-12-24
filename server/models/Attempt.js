const mongoose = require('mongoose');

const questionAttemptSchema = new mongoose.Schema({
  questionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Question', required: true },
  answer: { type: String, default: null },
  isCorrect: { type: Boolean, default: null },
  marksAwarded: { type: Number, default: 0 },
  timeSpent: { type: Number, default: 0 },
  note: { type: String, default: '' },
  questionImage: { type: String, default: null },
  noteImage: { type: String, default: null },
});

const attemptSchema = new mongoose.Schema({
  examId: { type: String, required: true },
  examType: { type: String, enum: ['fullmock', 'topicwise'], required: true },
  subject: String,
  topic: String,
  year: Number,
  attemptNumber: { type: Number, default: 1 },
  questions: [questionAttemptSchema],
  lastQuestionIndex: { type: Number, default: 0 },
  totalMarks: { type: Number, default: 0 },
  totalCorrect: { type: Number, default: 0 },
  totalWrong: { type: Number, default: 0 },
  totalAttempted: { type: Number, default: 0 },
  totalTime: { type: Number, default: 0 },
  elapsedTime: { type: Number, default: 0 },
  status: { type: String, enum: ['ongoing', 'submitted'], default: 'ongoing' },
  submittedAt: Date
}, { timestamps: true });

module.exports = mongoose.model('Attempt', attemptSchema);