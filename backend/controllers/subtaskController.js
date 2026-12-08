const { pool } = require('../config/db');

async function verifyTaskOwnership(taskId, userId) {
  const [rows] = await pool.query(
    'SELECT id FROM tasks WHERE id = ? AND user_id = ?',
    [taskId, userId]
  );
  return rows.length > 0;
}

async function createSubtask(req, res, next) {
  try {
    const taskId = Number(req.params.taskId);
    const title = (req.body.title || '').trim();

    if (!Number.isInteger(taskId) || taskId <= 0) {
      return res.status(400).json({ message: 'ID công việc không hợp lệ.' });
    }
    if (!title || title.length > 255) {
      return res.status(400).json({ message: 'Tiêu đề công việc con không được để trống và tối đa 255 ký tự.' });
    }

    const owns = await verifyTaskOwnership(taskId, req.user.id);
    if (!owns) {
      return res.status(404).json({ message: 'Không tìm thấy công việc.' });
    }

    const [result] = await pool.query(
      'INSERT INTO subtasks (task_id, title, is_done) VALUES (?, ?, FALSE)',
      [taskId, title]
    );

    const [rows] = await pool.query(
      'SELECT id, task_id, title, is_done, created_at FROM subtasks WHERE id = ?',
      [result.insertId]
    );
    const subtask = rows[0];
    return res.status(201).json({
      subtask: { ...subtask, is_done: Boolean(subtask.is_done) },
    });
  } catch (err) {
    next(err);
  }
}

async function updateSubtask(req, res, next) {
  try {
    const taskId = Number(req.params.taskId);
    const subtaskId = Number(req.params.subtaskId);

    if (!Number.isInteger(taskId) || !Number.isInteger(subtaskId) || taskId <= 0 || subtaskId <= 0) {
      return res.status(400).json({ message: 'ID không hợp lệ.' });
    }

    const owns = await verifyTaskOwnership(taskId, req.user.id);
    if (!owns) {
      return res.status(404).json({ message: 'Không tìm thấy công việc.' });
    }

    const fields = [];
    const params = [];

    if (req.body.title !== undefined) {
      const title = String(req.body.title).trim();
      if (!title || title.length > 255) {
        return res.status(400).json({ message: 'Tiêu đề công việc con không hợp lệ.' });
      }
      fields.push('title = ?');
      params.push(title);
    }

    if (req.body.is_done !== undefined) {
      fields.push('is_done = ?');
      params.push(Boolean(req.body.is_done));
    }

    if (fields.length === 0) {
      return res.status(400).json({ message: 'Không có dữ liệu cập nhật.' });
    }

    params.push(subtaskId, taskId);
    const [result] = await pool.query(
      `UPDATE subtasks SET ${fields.join(', ')} WHERE id = ? AND task_id = ?`,
      params
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Không tìm thấy công việc con.' });
    }

    const [rows] = await pool.query(
      'SELECT id, task_id, title, is_done, created_at FROM subtasks WHERE id = ?',
      [subtaskId]
    );
    const subtask = rows[0];
    return res.json({
      subtask: { ...subtask, is_done: Boolean(subtask.is_done) },
    });
  } catch (err) {
    next(err);
  }
}

async function deleteSubtask(req, res, next) {
  try {
    const taskId = Number(req.params.taskId);
    const subtaskId = Number(req.params.subtaskId);

    if (!Number.isInteger(taskId) || !Number.isInteger(subtaskId) || taskId <= 0 || subtaskId <= 0) {
      return res.status(400).json({ message: 'ID không hợp lệ.' });
    }

    const owns = await verifyTaskOwnership(taskId, req.user.id);
    if (!owns) {
      return res.status(404).json({ message: 'Không tìm thấy công việc.' });
    }

    const [result] = await pool.query(
      'DELETE FROM subtasks WHERE id = ? AND task_id = ?',
      [subtaskId, taskId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Không tìm thấy công việc con.' });
    }

    return res.json({ message: 'Đã xóa công việc con.' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createSubtask,
  updateSubtask,
  deleteSubtask,
};
