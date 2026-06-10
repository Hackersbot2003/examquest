const express = require('express');
const router = express.Router();
const Attempt = require('../models/Attempt');
const Question = require('../models/Question');

// Start or RESUME an attempt
router.post('/start', async (req, res) => {
  try {
    const { examId, examType, subject, topic, year } = req.body;

    // Resume existing ongoing attempt — answers already saved
    let attempt = await Attempt.findOne({ examId, status: 'ongoing' });
    if (attempt) return res.json({ attempt, resumed: true });

    let questions;
    if (examType === 'fullmock') {
      questions = await Question.find({ paperType: 'fullmock', year: parseInt(year) }).sort({ order: 1 });
    } else {
      questions = await Question.find({ paperType: 'topicwise', subject, topic }).sort({ order: 1 });
    }
    if (!questions.length) return res.status(404).json({ message: 'No questions found' });

    const prevCount = await Attempt.countDocuments({ examId, status: 'submitted' });

    attempt = new Attempt({
      examId, examType, subject, topic, year,
      attemptNumber: prevCount + 1,
      lastQuestionIndex: 0,
      elapsedTime: 0,
      questions: questions.map(q => ({
        questionId: q._id,
        answer: null, isCorrect: null, marksAwarded: 0, timeSpent: 0, note: ''
      }))
    });

    await attempt.save();
    res.json({ attempt, resumed: false });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Save answer + time for single question
router.patch('/:attemptId/question/:questionId', async (req, res) => {
  try {
    const { answer, timeSpent } = req.body;
    const attempt = await Attempt.findById(req.params.attemptId);
    if (!attempt) return res.status(404).json({ message: 'Attempt not found' });

    const qa = attempt.questions.find(q => q.questionId.toString() === req.params.questionId);
    if (!qa) return res.status(404).json({ message: 'Question not found' });

    if (answer !== undefined) qa.answer = answer;
    if (timeSpent !== undefined) qa.timeSpent = timeSpent;

    await attempt.save();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Save current question position + elapsed time (for resume)
router.patch('/:attemptId/progress', async (req, res) => {
  try {
    const { lastQuestionIndex, elapsedTime } = req.body;
    const attempt = await Attempt.findById(req.params.attemptId);
    if (!attempt) return res.status(404).json({ message: 'Attempt not found' });

    if (lastQuestionIndex !== undefined) attempt.lastQuestionIndex = lastQuestionIndex;
    if (elapsedTime !== undefined) attempt.elapsedTime = elapsedTime;

    await attempt.save();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Save note (never erased)
router.patch('/:attemptId/note/:questionId', async (req, res) => {
  try {
    const { note } = req.body;
    const attempt = await Attempt.findById(req.params.attemptId);
    if (!attempt) return res.status(404).json({ message: 'Attempt not found' });

    const qa = attempt.questions.find(q => q.questionId.toString() === req.params.questionId);
    if (qa) qa.note = note;

    await attempt.save();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Submit exam
router.post('/:attemptId/submit', async (req, res) => {
  try {
    const { totalTime } = req.body;
    const attempt = await Attempt.findById(req.params.attemptId).populate('questions.questionId');
    if (!attempt) return res.status(404).json({ message: 'Attempt not found' });

    let totalMarks = 0, totalCorrect = 0, totalWrong = 0, totalAttempted = 0;

    for (const qa of attempt.questions) {
      const q = qa.questionId;
      if (!q) continue;
      if (qa.answer !== null && qa.answer !== '') {
        totalAttempted++;
        if (qa.answer.toString().trim().toLowerCase() === q.correct.toString().trim().toLowerCase()) {
          qa.isCorrect = true;
          qa.marksAwarded = q.marks;
          totalCorrect++;
          totalMarks += q.marks;
        } else {
          qa.isCorrect = false;
          qa.marksAwarded = -q.negative;
          totalWrong++;
          totalMarks -= q.negative;
        }
      }
    }

    attempt.totalMarks = Math.max(0, parseFloat(totalMarks.toFixed(2)));
    attempt.totalCorrect = totalCorrect;
    attempt.totalWrong = totalWrong;
    attempt.totalAttempted = totalAttempted;
    attempt.totalTime = totalTime || 0;
    attempt.status = 'submitted';
    attempt.submittedAt = new Date();

    await attempt.save();
    res.json(attempt);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Retest — new attempt, copy notes, clear answers+timers
router.post('/retest', async (req, res) => {
  try {
    const { examId, examType, subject, topic, year } = req.body;

    const lastAttempt = await Attempt.findOne({ examId, status: 'submitted' }).sort({ attemptNumber: -1 });
    const notesMap = {};
    if (lastAttempt) {
      lastAttempt.questions.forEach(q => {
        if (q.note) notesMap[q.questionId.toString()] = q.note;
      });
    }

    await Attempt.deleteOne({ examId, status: 'ongoing' });

    let questions;
    if (examType === 'fullmock') {
      questions = await Question.find({ paperType: 'fullmock', year: parseInt(year) }).sort({ order: 1 });
    } else {
      questions = await Question.find({ paperType: 'topicwise', subject, topic }).sort({ order: 1 });
    }

    const prevCount = await Attempt.countDocuments({ examId, status: 'submitted' });

    const attempt = new Attempt({
      examId, examType, subject, topic, year,
      attemptNumber: prevCount + 1,
      lastQuestionIndex: 0,
      elapsedTime: 0,
      questions: questions.map(q => ({
        questionId: q._id,
        answer: null, isCorrect: null, marksAwarded: 0, timeSpent: 0,
        note: notesMap[q._id.toString()] || ''
      }))
    });

    await attempt.save();
    res.json(attempt);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get submitted attempt for review (latest)
router.get('/review/:examId', async (req, res) => {
  try {
    const attempt = await Attempt.findOne({ examId: req.params.examId, status: 'submitted' })
      .sort({ attemptNumber: -1 })
      .populate('questions.questionId');
    if (!attempt) return res.status(404).json({ message: 'No submitted attempt found' });
    res.json(attempt);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Check if ongoing attempt exists (for continue button)
router.get('/ongoing/:examId', async (req, res) => {
  try {
    const attempt = await Attempt.findOne({ examId: req.params.examId, status: 'ongoing' });
    res.json(attempt || null);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;

// Batch check ongoing status for multiple exams
router.post('/status-batch', async (req, res) => {
  try {
    const { examIds } = req.body;
    const attempts = await Attempt.find({ examId: { $in: examIds }, status: 'ongoing' });
    const map = {};
    attempts.forEach(a => { map[a.examId] = { _id: a._id, lastQuestionIndex: a.lastQuestionIndex, elapsedTime: a.elapsedTime, questions: a.questions }; });
    res.json(map);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Batch check submitted status for multiple exams
router.post('/submitted-batch', async (req, res) => {
  try {
    const { examIds } = req.body;
    const results = await Promise.all(examIds.map(async (examId) => {
      const attempt = await Attempt.findOne({ examId, status: 'submitted' })
        .sort({ attemptNumber: -1 })
        .populate('questions.questionId', 'marks');
      if (!attempt) return [examId, null];
      const totalQuestions = attempt.questions.length;
      return [examId, {
        totalAttempted: attempt.totalAttempted,
        totalCorrect: attempt.totalCorrect,
        totalWrong: attempt.totalWrong,
        totalQuestions,
        totalMarks: attempt.totalMarks,
        attemptNumber: attempt.attemptNumber
      }];
    }));
    const map = Object.fromEntries(results);
    res.json(map);
  } catch (err) { res.status(500).json({ message: err.message }); }
});
