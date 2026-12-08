const { pool } = require('../config/db');
const { normalizeDatetime } = require('./taskController');

async function listReminders(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT r.id, r.task_id, r.remind_at, r.channel, r.is_sent,
              t.title AS task_title, t.due_date AS task_due_date, t.status AS task_status
       FROM reminders r
       INNER JOIN tasks t ON t.id = r.task_id
       WHERE t.user_id = ? AND t.deleted_at IS NULL
       ORDER BY r.is_sent ASC, r.remind_at ASC`,
      [req.user.id]
    );
    return res.json({
      reminders: rows.map((r) => ({ ...r, is_sent: Boolean(r.is_sent) })),
    });
  } catch (err) {
    next(err);
  }
}

async function listDueReminders(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT r.id, r.task_id, r.remind_at, r.channel, r.is_sent,
              t.title AS task_title, t.due_date AS task_due_date
       FROM reminders r
       INNER JOIN tasks t ON t.id = r.task_id
       WHERE t.user_id = ?
         AND t.deleted_at IS NULL
         AND t.status != 'done'
         AND r.channel = 'web'
         AND r.is_sent = FALSE
         AND r.remind_at <= NOW()
       ORDER BY r.remind_at ASC`,
      [req.user.id]
    );
    return res.json({
      reminders: rows.map((r) => ({ ...r, is_sent: Boolean(r.is_sent) })),
    });
  } catch (err) {
    next(err);
  }
}

async function createReminder(req, res, next) {
  try {
    const taskId = Number(req.params.taskId);
    const remindAt = normalizeDatetime(req.body.remind_at, '09:00:00');
    const channel = req.body.channel === 'email' ? 'email' : 'web';

    if (!Number.isInteger(taskId) || taskId <= 0) {
      return res.status(400).json({ message: 'ID công việc không hợp lệ.' });
    }
    if (!remindAt) {
      return res.status(400).json({ message: 'Vui lòng chọn thời điểm nhắc nhở hợp lệ.' });
    }

    const [taskRows] = await pool.query(
      'SELECT id FROM tasks WHERE id = ? AND user_id = ?',
      [taskId, req.user.id]
    );
    if (taskRows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy công việc.' });
    }

    const [result] = await pool.query(
      'INSERT INTO reminders (task_id, remind_at, channel, is_sent) VALUES (?, ?, ?, FALSE)',
      [taskId, remindAt, channel]
    );

    const [rows] = await pool.query(
      'SELECT id, task_id, remind_at, channel, is_sent FROM reminders WHERE id = ?',
      [result.insertId]
    );
    return res.status(201).json({
      reminder: { ...rows[0], is_sent: Boolean(rows[0].is_sent) },
    });
  } catch (err) {
    next(err);
  }
}

async function markReminderSent(req, res, next) {
  try {
    const reminderId = Number(req.params.id);
    if (!Number.isInteger(reminderId) || reminderId <= 0) {
      return res.status(400).json({ message: 'ID lịch nhắc không hợp lệ.' });
    }

    const [result] = await pool.query(
      `UPDATE reminders r
       INNER JOIN tasks t ON t.id = r.task_id
       SET r.is_sent = TRUE
       WHERE r.id = ? AND t.user_id = ?`,
      [reminderId, req.user.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Không tìm thấy lịch nhắc.' });
    }
    return res.json({ message: 'Đã đánh dấu đã nhắc.' });
  } catch (err) {
    next(err);
  }
}

async function deleteReminder(req, res, next) {
  try {
    const reminderId = Number(req.params.id);
    if (!Number.isInteger(reminderId) || reminderId <= 0) {
      return res.status(400).json({ message: 'ID lịch nhắc không hợp lệ.' });
    }

    const [result] = await pool.query(
      `DELETE r FROM reminders r
       INNER JOIN tasks t ON t.id = r.task_id
       WHERE r.id = ? AND t.user_id = ?`,
      [reminderId, req.user.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Không tìm thấy lịch nhắc.' });
    }
    return res.json({ message: 'Đã xóa lịch nhắc.' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listReminders,
  listDueReminders,
  createReminder,
  markReminderSent,
  deleteReminder,
};
