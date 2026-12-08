const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const cors = require('cors');
const { testConnection } = require('./config/db');

const authRoutes = require('./routes/authRoutes');
const taskRoutes = require('./routes/taskRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const tagRoutes = require('./routes/tagRoutes');
const reminderRoutes = require('./routes/reminderRoutes');
const settingsRoutes = require('./routes/settingsRoutes');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Health check endpoint
app.get('/api/health', async (req, res) => {
  try {
    await testConnection();
    res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    res.status(500).json({
      status: 'error',
      database: 'disconnected',
      message: err.message,
    });
  }
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/tags', tagRoutes);
app.use('/api/reminders', reminderRoutes);
app.use('/api/settings', settingsRoutes);

// 404 for unknown API routes
app.use('/api', (req, res) => {
  res.status(404).json({ message: 'API endpoint không tồn tại.' });
});

// Serve static frontend files
const frontendDir = path.join(__dirname, '..', 'frontend');
app.use(express.static(frontendDir));

app.get('*', (req, res) => {
  res.sendFile(path.join(frontendDir, 'index.html'));
});

// Central error handler
app.use((err, req, res, next) => {
  console.error('[Server Error]', err);
  if (err.code === 'ECONNREFUSED' || err.code === 'ER_ACCESS_DENIED_ERROR' || err.code === 'ER_BAD_DB_ERROR') {
    return res.status(503).json({
      message: 'Không thể kết nối cơ sở dữ liệu MySQL. Vui lòng kiểm tra cấu hình backend/.env và đảm bảo MySQL đang chạy.',
    });
  }
  const status = err.status || 500;
  res.status(status).json({
    message: err.message || 'Đã xảy ra lỗi máy chủ nội bộ.',
  });
});

async function start() {
  try {
    await testConnection();
    console.log('✅ Đã kết nối MySQL database:', process.env.DB_NAME || 'todo_app');
  } catch (err) {
    console.warn('⚠️  Cảnh báo: Chưa kết nối được MySQL:', err.message);
    console.warn('   Hãy kiểm tra MySQL Server và cấu hình trong backend/.env.');
  }

  app.listen(PORT, () => {
    console.log(`🚀 ToDo List server đang chạy tại http://localhost:${PORT}`);
  });
}

if (require.main === module) {
  start();
}

module.exports = app;
