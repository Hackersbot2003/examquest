const express = require('express');
const router = express.Router();
const Attempt = require('../models/Attempt');
const Question = require('../models/Question');

// Start or RESUME an attempt
router.post('/start', async (req, res) => {
  try {
    const { examType, subject, topic, year } = req.body;
    // Decode examId to ensure consistent storage (no %20 encoding in DB)
    const examId = decodeURIComponent(req.body.examId);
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
        answer: null, isCorrect: null, marksAwarded: 0, timeSpent: 0, note: '',
        questionImage: null, noteImage: null
      }))
    });
    await attempt.save();
    res.json({ attempt, resumed: false });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Save answer + time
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

// Save progress (position + elapsed time)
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

// Save note text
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

// Save question image URL (user-uploaded diagram for this question)
router.patch('/:attemptId/question-image/:questionId', async (req, res) => {
  try {
    const { questionImage } = req.body;
    const attempt = await Attempt.findById(req.params.attemptId);
    if (!attempt) return res.status(404).json({ message: 'Attempt not found' });
    const qa = attempt.questions.find(q => q.questionId.toString() === req.params.questionId);
    if (qa) qa.questionImage = questionImage;
    await attempt.save();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Save note image URL (user-uploaded answer/explanation image)
router.patch('/:attemptId/note-image/:questionId', async (req, res) => {
  try {
    const { noteImage } = req.body;
    const attempt = await Attempt.findById(req.params.attemptId);
    if (!attempt) return res.status(404).json({ message: 'Attempt not found' });
    const qa = attempt.questions.find(q => q.questionId.toString() === req.params.questionId);
    if (qa) qa.noteImage = noteImage;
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
    const attempt = await Attempt.findById(req.params.attemptId)
      .populate('questions.questionId', 'correct marks negative type');
    if (!attempt) return res.status(404).json({ message: 'Attempt not found' });

    let totalMarks = 0, totalCorrect = 0, totalWrong = 0, totalAttempted = 0;
    for (const qa of attempt.questions) {
      const q = qa.questionId;
      if (!q) continue;
      const ans = qa.answer;
      if (ans !== null && ans !== undefined && ans !== '') {
        totalAttempted++;
        const correct = q.correct?.toString().trim().toLowerCase();
        const given = ans.toString().trim().toLowerCase();
        if (given === correct) {
          qa.isCorrect = true;
          qa.marksAwarded = q.marks || 1;
          totalCorrect++;
          totalMarks += q.marks || 1;
        } else {
          qa.isCorrect = false;
          qa.marksAwarded = -(q.negative || 0.33);
          totalWrong++;
          totalMarks -= q.negative || 0.33;
        }
      } else {
        qa.isCorrect = null;
        qa.marksAwarded = 0;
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

// Retest — preserve notes, noteImage, questionImage — clear answers+timers only
router.post('/retest', async (req, res) => {
  try {
    const { examType, subject, topic, year } = req.body;
    const examId = decodeURIComponent(req.body.examId);

    const lastAttempt = await Attempt.findOne({ examId, status: 'submitted' }).sort({ attemptNumber: -1 });
    const preserveMap = {};
    if (lastAttempt) {
      lastAttempt.questions.forEach(q => {
        preserveMap[q.questionId.toString()] = {
          note: q.note || '',
          questionImage: q.questionImage || null,
          noteImage: q.noteImage || null,
        };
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
      lastQuestionIndex: 0, elapsedTime: 0,
      questions: questions.map(q => ({
        questionId: q._id,
        answer: null, isCorrect: null, marksAwarded: 0, timeSpent: 0,
        note: preserveMap[q._id.toString()]?.note || '',
        questionImage: preserveMap[q._id.toString()]?.questionImage || null,
        noteImage: preserveMap[q._id.toString()]?.noteImage || null,
      }))
    });
    await attempt.save();
    res.json(attempt);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get submitted attempt for review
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

// Check ongoing attempt
router.get('/ongoing/:examId', async (req, res) => {
  try {
    const attempt = await Attempt.findOne({ examId: req.params.examId, status: 'ongoing' });
    res.json(attempt || null);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Batch check ongoing
router.post('/status-batch', async (req, res) => {
  try {
    const { examIds } = req.body;
    const decodedIds = examIds.map(id => decodeURIComponent(id));
    const attempts = await Attempt.find({ examId: { $in: decodedIds }, status: 'ongoing' });
    const map = {};
    attempts.forEach(a => { map[a.examId] = { _id: a._id, lastQuestionIndex: a.lastQuestionIndex, elapsedTime: a.elapsedTime, questions: a.questions }; });
    res.json(map);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Batch check submitted
router.post('/submitted-batch', async (req, res) => {
  try {
    const { examIds } = req.body;
    const decodedIds = examIds.map(id => decodeURIComponent(id));
    const results = await Promise.all(decodedIds.map(async (examId) => {
      const attempt = await Attempt.findOne({ examId, status: 'submitted' })
        .sort({ attemptNumber: -1 })
        .populate('questions.questionId', 'marks correct negative');
      if (!attempt) return [examId, null];

      // Recalculate if totalCorrect/totalWrong are missing (legacy attempts)
      let totalCorrect = attempt.totalCorrect || 0;
      let totalWrong = attempt.totalWrong || 0;
      let totalAttempted = attempt.totalAttempted || 0;
      let totalMarks = attempt.totalMarks || 0;

      // Always recalculate from raw answers to ensure accuracy
      totalCorrect = 0; totalWrong = 0; totalAttempted = 0; totalMarks = 0;
      for (const qa of attempt.questions) {
        const q = qa.questionId;
        if (!q) continue;
        const ans = qa.answer;
        if (ans !== null && ans !== undefined && ans !== '') {
          totalAttempted++;
          const correct = q.correct?.toString().trim().toLowerCase();
          const given = ans.toString().trim().toLowerCase();
          if (given === correct) {
            totalCorrect++;
            totalMarks += q.marks || 1;
          } else {
            totalWrong++;
            totalMarks -= q.negative || 0.33;
          }
        }
      }
      totalMarks = Math.max(0, parseFloat(totalMarks.toFixed(2)));
      // Persist if changed
      if (attempt.totalCorrect !== totalCorrect || attempt.totalWrong !== totalWrong || attempt.totalAttempted !== totalAttempted) {
        attempt.totalCorrect = totalCorrect;
        attempt.totalWrong = totalWrong;
        attempt.totalAttempted = totalAttempted;
        attempt.totalMarks = totalMarks;
        await attempt.save();
      }

      return [examId, {
        totalAttempted,
        totalCorrect,
        totalWrong,
        totalQuestions: attempt.questions.length,
        totalMarks: attempt.totalMarks,
        attemptNumber: attempt.attemptNumber || 1
      }];
    }));
    res.json(Object.fromEntries(results));
  } catch (err) { res.status(500).json({ message: err.message }); }
});

module.exports = router;