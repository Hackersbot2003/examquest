const dns = require("dns");
dns.setServers(['8.8.8.8', '8.8.4.4']);

require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const authRoutes = require('./routes/auth');
const questionRoutes = require('./routes/questions');
const examRoutes = require('./routes/exams');
const attemptRoutes = require('./routes/attempts');
const analyticsRoutes = require('./routes/analytics');
const uploadRoutes = require('./routes/upload');

const app = express();

app.use(cors({ origin: '*', credentials: true }));
app.use(express.json({ limit: '50mb' }));

// ── MongoDB connection ─────────────────────────────────────
let lastDbError = null;

if (!process.env.MONGO_URI) {
  lastDbError = 'MONGO_URI is not set. Add it in your server .env or in Render → Environment.';
  console.error('❌', lastDbError);
} else {
  mongoose
    .connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 15000 })
    .then(() => {
      lastDbError = null;
      console.log('✅ MongoDB connected');
    })
    .catch((err) => {
      lastDbError = err.message;
      console.error('❌ MongoDB connection failed:', err.message);
    });
}

mongoose.connection.on('disconnected', () => console.warn('⚠️ MongoDB disconnected'));
mongoose.connection.on('connected', () => { lastDbError = null; });

// Health check: open https://YOUR-BACKEND/api/health in a browser
app.get('/api/health', (req, res) => {
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  res.json({
    server: 'ok',
    mongo: states[mongoose.connection.readyState],
    mongoError: lastDbError,
  });
});

// Fail fast with a clear message if the DB is down (instead of a 10s buffering timeout)
app.use('/api', (req, res, next) => {
  if (req.path === '/health') return next();
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      message:
        'Database not connected. ' +
        (lastDbError || 'Still connecting, try again in a few seconds.') +
        ' Check MONGO_URI and MongoDB Atlas Network Access (allow 0.0.0.0/0).',
    });
  }
  next();
});

app.use('/api/auth', authRoutes);
app.use('/api/questions', questionRoutes);
app.use('/api/exams', examRoutes);
app.use('/api/attempts', attemptRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/upload', uploadRoutes);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
