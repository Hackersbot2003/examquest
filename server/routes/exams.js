const express = require('express');
const router = express.Router();
const Question = require('../models/Question');

// Get all available full mock papers (by year)
router.get('/fullmock', async (req, res) => {
  try {
    const years = await Question.distinct('year', { paperType: 'fullmock', year: { $ne: null } });
    const papers = await Promise.all(years.sort((a, b) => b - a).map(async (year) => {
      const count = await Question.countDocuments({ paperType: 'fullmock', year });
      return { year, count };
    }));
    res.json(papers);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get all topic-wise papers grouped by subject > topic
router.get('/topicwise', async (req, res) => {
  try {
    const subjects = await Question.distinct('subject', { paperType: 'topicwise' });
    const result = await Promise.all(subjects.map(async (subject) => {
      const topics = await Question.distinct('topic', { paperType: 'topicwise', subject });
      const topicsWithCount = await Promise.all(topics.map(async (topic) => {
        const count = await Question.countDocuments({ paperType: 'topicwise', subject, topic });
        return { topic, count };
      }));
      return { subject, topics: topicsWithCount };
    }));
    res.json(result);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;