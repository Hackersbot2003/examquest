const express = require('express');
const router = express.Router();
const Attempt = require('../models/Attempt');
const Question = require('../models/Question');

router.get('/dashboard', async (req, res) => {
  try {
    const attempts = await Attempt.find({ status: 'submitted' }).populate('questions.questionId');

    const subjectStats = {};
    const yearStats = {};
    let totalAttempted = 0, totalCorrect = 0, totalWrong = 0, totalUnattempted = 0;

    for (const attempt of attempts) {
      for (const qa of attempt.questions) {
        const q = qa.questionId;
        if (!q) continue;

        const subject = q.subject;
        if (!subjectStats[subject]) {
          subjectStats[subject] = { subject, attempted: 0, correct: 0, wrong: 0, unattempted: 0, topics: {} };
        }
        const topic = q.topic;
        if (!subjectStats[subject].topics[topic]) {
          subjectStats[subject].topics[topic] = { topic, attempted: 0, correct: 0, wrong: 0, unattempted: 0 };
        }

        if (qa.answer !== null && qa.answer !== '') {
          totalAttempted++;
          subjectStats[subject].attempted++;
          subjectStats[subject].topics[topic].attempted++;
          if (qa.isCorrect) {
            totalCorrect++;
            subjectStats[subject].correct++;
            subjectStats[subject].topics[topic].correct++;
          } else {
            totalWrong++;
            subjectStats[subject].wrong++;
            subjectStats[subject].topics[topic].wrong++;
          }
        } else {
          totalUnattempted++;
          subjectStats[subject].unattempted++;
          subjectStats[subject].topics[topic].unattempted++;
        }

        if (attempt.year) {
          const yr = attempt.year.toString();
          if (!yearStats[yr]) yearStats[yr] = { year: yr, attempted: 0, correct: 0, wrong: 0, score: 0 };
          if (qa.answer !== null && qa.answer !== '') {
            yearStats[yr].attempted++;
            if (qa.isCorrect) yearStats[yr].correct++;
          }
        }
      }

      if (attempt.year) {
        const yr = attempt.year.toString();
        if (!yearStats[yr]) yearStats[yr] = { year: yr, attempted: 0, correct: 0, wrong: 0, score: 0 };
        yearStats[yr].score = Math.max(yearStats[yr].score, attempt.totalMarks);
      }
    }

    const subjectArray = Object.values(subjectStats).map(s => ({
      ...s,
      topics: Object.values(s.topics)
    }));

    res.json({
      overall: { totalAttempted, totalCorrect, totalWrong, totalUnattempted },
      subjects: subjectArray,
      years: Object.values(yearStats).sort((a, b) => b.year - a.year)
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
