const express = require('express');
const router = express.Router();
const Question = require('../models/Question');
const authMiddleware = require('../middleware/auth');

// Upload questions from JSON (admin only)
router.post('/upload', authMiddleware, async (req, res) => {
  try {
    const { questions } = req.body;
    if (!Array.isArray(questions) || questions.length === 0)
      return res.status(400).json({ message: 'questions array required' });
    // Sanitize image field — replace "null" string with actual null
    const sanitized = questions.map(q => ({
      ...q,
      image: (!q.image || q.image === 'null' || q.image === '') ? null : q.image
    }));
    const inserted = await Question.insertMany(sanitized);
    res.json({ message: `${inserted.length} questions uploaded`, count: inserted.length });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Fix bad "null" string image values (run once via POST /api/questions/fix-images)
router.post('/fix-images', async (req, res) => {
  try {
    const result = await Question.updateMany({ image: 'null' }, { $set: { image: null } });
    res.json({ message: `Fixed ${result.modifiedCount} questions` });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get all subjects
router.get('/subjects', async (req, res) => {
  try {
    res.json(await Question.distinct('subject'));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get topics by subject
router.get('/topics/:subject', async (req, res) => {
  try {
    res.json(await Question.distinct('topic', { subject: req.params.subject }));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get all years (for full mock)
router.get('/years', async (req, res) => {
  try {
    const years = await Question.distinct('year', { paperType: 'fullmock', year: { $ne: null } });
    res.json(years.sort((a, b) => b - a));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get questions for a full mock year
router.get('/fullmock/:year', async (req, res) => {
  try {
    const questions = await Question.find({ paperType: 'fullmock', year: parseInt(req.params.year) }).sort({ order: 1 });
    res.json(questions);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get questions for a topic
router.get('/topicwise/:subject/:topic', async (req, res) => {
  try {
    const questions = await Question.find({
      paperType: 'topicwise',
      subject: decodeURIComponent(req.params.subject),
      topic: decodeURIComponent(req.params.topic)
    }).sort({ order: 1 });
    res.json(questions);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Delete all questions for a year (admin)
router.delete('/fullmock/:year', authMiddleware, async (req, res) => {
  try {
    const result = await Question.deleteMany({ paperType: 'fullmock', year: parseInt(req.params.year) });
    res.json({ message: `Deleted ${result.deletedCount} questions for year ${req.params.year}` });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Delete all questions for a topic (admin)
router.delete('/topicwise/:subject/:topic', authMiddleware, async (req, res) => {
  try {
    const result = await Question.deleteMany({
      paperType: 'topicwise',
      subject: decodeURIComponent(req.params.subject),
      topic: decodeURIComponent(req.params.topic)
    });
    res.json({ message: `Deleted ${result.deletedCount} questions` });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Delete all questions for a subject (admin)
router.delete('/subject/:subject', authMiddleware, async (req, res) => {
  try {
    const result = await Question.deleteMany({ subject: decodeURIComponent(req.params.subject) });
    res.json({ message: `Deleted ${result.deletedCount} questions for subject ${req.params.subject}` });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;