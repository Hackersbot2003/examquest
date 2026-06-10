const express = require('express');
const router = express.Router();
const Question = require('../models/Question');
const authMiddleware = require('../middleware/auth');

// Upload questions from JSON (admin only)
router.post('/upload', authMiddleware, async (req, res) => {
  try {
    const { questions } = req.body; // array of question objects
    if (!Array.isArray(questions) || questions.length === 0)
      return res.status(400).json({ message: 'questions array required' });

    const inserted = await Question.insertMany(questions);
    res.json({ message: `${inserted.length} questions uploaded`, count: inserted.length });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get all subjects
router.get('/subjects', async (req, res) => {
  try {
    const subjects = await Question.distinct('subject');
    res.json(subjects);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get topics by subject
router.get('/topics/:subject', async (req, res) => {
  try {
    const topics = await Question.distinct('topic', { subject: req.params.subject });
    res.json(topics);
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
    const questions = await Question.find({
      paperType: 'fullmock',
      year: parseInt(req.params.year)
    }).sort({ order: 1 });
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
      subject: req.params.subject,
      topic: req.params.topic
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
    const result = await Question.deleteMany({ paperType: 'topicwise', subject: req.params.subject, topic: req.params.topic });
    res.json({ message: `Deleted ${result.deletedCount} questions` });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Delete all questions for a subject (admin)
router.delete('/subject/:subject', authMiddleware, async (req, res) => {
  try {
    const result = await Question.deleteMany({ subject: req.params.subject });
    res.json({ message: `Deleted ${result.deletedCount} questions for subject ${req.params.subject}` });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
