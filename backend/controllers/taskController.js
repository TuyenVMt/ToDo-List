const { pool } = require('../config/db');

const VALID_STATUSES = new Set(['todo', 'in_progress', 'done']);
const VALID_PRIORITIES = new Set(['low', 'medium', 'high']);

function normalizeDatetime(value, defaultTime = '00:00:00') {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;

  const str = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return `${str} ${defaultTime}`;
  }
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}$/.test(str)) {
    return `${str.replace('T', ' ')}:00`;
  }
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}/.test(str)) {
    return str.replace('T', ' ').slice(0, 19);
  }
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return null;
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

async function hydrateTasks(tasks) {
  if (!tasks || tasks.length === 0) return [];

  const taskIds = tasks.map((t) => t.id);

  const [subtaskRows] = await pool.query(
    `SELECT id, task_id, title, is_done, created_at
     FROM subtasks
     WHERE task_id IN (?)
     ORDER BY created_at ASC, id ASC`,
    [taskIds]
  );

  const [tagRows] = await pool.query(
    `SELECT tt.task_id, tg.id, tg.name
     FROM task_tags tt
     INNER JOIN tags tg ON tg.id = tt.tag_id
     WHERE tt.task_id IN (?)
     ORDER BY tg.name ASC`,
    [taskIds]
  );

  const [reminderRows] = await pool.query(
    `SELECT id, task_id, remind_at, channel, is_sent
     FROM reminders
     WHERE task_id IN (?)
     ORDER BY remind_at ASC`,
    [taskIds]
  );

  const subtasksMap = new Map();
  for (const s of subtaskRows) {
    if (!subtasksMap.has(s.task_id)) subtasksMap.set(s.task_id, []);
    subtasksMap.get(s.task_id).push({
      id: s.id,
      task_id: s.task_id,
      title: s.title,
      is_done: Boolean(s.is_done),
      created_at: s.created_at,
    });
  }

  const tagsMap = new Map();
  for (const tg of tagRows) {
    if (!tagsMap.has(tg.task_id)) tagsMap.set(tg.task_id, []);
    tagsMap.get(tg.task_id).push({ id: tg.id, name: tg.name });
  }

  const remindersMap = new Map();
  for (const r of reminderRows) {
    if (!remindersMap.has(r.task_id)) remindersMap.set(r.task_id, []);
    remindersMap.get(r.task_id).push({
      id: r.id,
      task_id: r.task_id,
      remind_at: r.remind_at,
      channel: r.channel,
      is_sent: Boolean(r.is_sent),
    });
  }

  return tasks.map((t) => ({
    ...t,
    is_archived: Boolean(t.is_archived),
    subtasks: subtasksMap.get(t.id) || [],
    tags: tagsMap.get(t.id) || [],
    reminders: remindersMap.get(t.id) || [],
  }));
}

async function fetchSingleTask(taskId, userId) {
  const [rows] = await pool.query(
    `SELECT t.*, c.name AS category_name, c.color AS category_color
     FROM tasks t
     LEFT JOIN categories c ON c.id = t.category_id
     WHERE t.id = ? AND t.user_id = ?`,
    [taskId, userId]
  );
  if (rows.length === 0) return null;
  const hydrated = await hydrateTasks(rows);
  return hydrated[0];
}

async function getStats(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT
        SUM(CASE WHEN deleted_at IS NULL AND is_archived = FALSE THEN 1 ELSE 0 END) AS all_active,
        SUM(CASE WHEN deleted_at IS NULL AND is_archived = FALSE AND status = 'todo' THEN 1 ELSE 0 END) AS todo_count,
        SUM(CASE WHEN deleted_at IS NULL AND is_archived = FALSE AND status = 'in_progress' THEN 1 ELSE 0 END) AS in_progress_count,
        SUM(CASE WHEN deleted_at IS NULL AND is_archived = FALSE AND status = 'done' THEN 1 ELSE 0 END) AS done_count,
        SUM(CASE WHEN deleted_at IS NULL AND is_archived = FALSE AND DATE(due_date) = CURDATE() THEN 1 ELSE 0 END) AS today_count,
        SUM(CASE WHEN deleted_at IS NULL AND is_archived = FALSE AND due_date IS NOT NULL AND DATE(due_date) >= CURDATE() AND DATE(due_date) <= DATE_ADD(CURDATE(), INTERVAL 7 DAY) THEN 1 ELSE 0 END) AS upcoming_count,
        SUM(CASE WHEN deleted_at IS NULL AND is_archived = FALSE AND status != 'done' AND due_date IS NOT NULL AND due_date < NOW() THEN 1 ELSE 0 END) AS overdue_count,
        SUM(CASE WHEN deleted_at IS NULL AND is_archived = TRUE THEN 1 ELSE 0 END) AS archived_count,
        SUM(CASE WHEN deleted_at IS NOT NULL THEN 1 ELSE 0 END) AS trash_count
       FROM tasks
       WHERE user_id = ?`,
      [req.user.id]
    );

    const row = rows[0] || {};
    return res.json({
      stats: {
        all: Number(row.all_active) || 0,
        todo: Number(row.todo_count) || 0,
        in_progress: Number(row.in_progress_count) || 0,
        done: Number(row.done_count) || 0,
        today: Number(row.today_count) || 0,
        upcoming: Number(row.upcoming_count) || 0,
        overdue: Number(row.overdue_count) || 0,
        archived: Number(row.archived_count) || 0,
        trash: Number(row.trash_count) || 0,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function listTasks(req, res, next) {
  try {
    const {
      view = 'all',
      status,
      priority,
      category_id,
      tag_id,
      search,
      sort = 'position',
    } = req.query;

    const conditions = ['t.user_id = ?'];
    const params = [req.user.id];

    if (view === 'trash') {
      conditions.push('t.deleted_at IS NOT NULL');
    } else if (view === 'archived') {
      conditions.push('t.deleted_at IS NULL AND t.is_archived = TRUE');
    } else {
      conditions.push('t.deleted_at IS NULL AND t.is_archived = FALSE');
      if (view === 'today') {
        conditions.push('DATE(t.due_date) = CURDATE()');
      } else if (view === 'upcoming') {
        conditions.push(
          't.due_date IS NOT NULL AND DATE(t.due_date) >= CURDATE() AND DATE(t.due_date) <= DATE_ADD(CURDATE(), INTERVAL 7 DAY)'
        );
      } else if (view === 'overdue') {
        conditions.push("t.status != 'done' AND t.due_date IS NOT NULL AND t.due_date < NOW()");
      }
    }

    if (status && VALID_STATUSES.has(status)) {
      conditions.push('t.status = ?');
      params.push(status);
    }

    if (priority && VALID_PRIORITIES.has(priority)) {
      conditions.push('t.priority = ?');
      params.push(priority);
    }

    if (category_id === 'none') {
      conditions.push('t.category_id IS NULL');
    } else if (category_id !== undefined && category_id !== '') {
      const catNum = Number(category_id);
      if (Number.isInteger(catNum) && catNum > 0) {
        conditions.push('t.category_id = ?');
        params.push(catNum);
      }
    }

    if (tag_id !== undefined && tag_id !== '') {
      const tagNum = Number(tag_id);
      if (Number.isInteger(tagNum) && tagNum > 0) {
        conditions.push(
          'EXISTS (SELECT 1 FROM task_tags tt WHERE tt.task_id = t.id AND tt.tag_id = ?)'
        );
        params.push(tagNum);
      }
    }

    if (search && String(search).trim()) {
      const like = `%${String(search).trim()}%`;
      conditions.push('(t.title LIKE ? OR t.description LIKE ?)');
      params.push(like, like);
    }

    let orderBy = 't.position ASC, t.created_at DESC';
    switch (sort) {
      case 'due_date_asc':
        orderBy = 't.due_date IS NULL ASC, t.due_date ASC, t.id DESC';
        break;
      case 'due_date_desc':
        orderBy = 't.due_date IS NULL ASC, t.due_date DESC, t.id DESC';
        break;
      case 'priority_desc':
        orderBy = "FIELD(t.priority, 'high', 'medium', 'low') ASC, t.due_date IS NULL ASC, t.due_date ASC";
        break;
      case 'priority_asc':
        orderBy = "FIELD(t.priority, 'low', 'medium', 'high') ASC, t.due_date IS NULL ASC, t.due_date ASC";
        break;
      case 'created_desc':
        orderBy = 't.created_at DESC, t.id DESC';
        break;
      case 'created_asc':
        orderBy = 't.created_at ASC, t.id ASC';
        break;
      case 'position':
      default:
        orderBy = 't.position ASC, t.created_at DESC';
        break;
    }

    const [rows] = await pool.query(
      `SELECT t.*, c.name AS category_name, c.color AS category_color
       FROM tasks t
       LEFT JOIN categories c ON c.id = t.category_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY ${orderBy}`,
      params
    );

    const tasks = await hydrateTasks(rows);
    return res.json({ tasks });
  } catch (err) {
    next(err);
  }
}

async function getTaskById(req, res, next) {
  try {
    const taskId = Number(req.params.id);
    if (!Number.isInteger(taskId) || taskId <= 0) {
      return res.status(400).json({ message: 'ID công việc không hợp lệ.' });
    }
    const task = await fetchSingleTask(taskId, req.user.id);
    if (!task) {
      return res.status(404).json({ message: 'Không tìm thấy công việc.' });
    }
    return res.json({ task });
  } catch (err) {
    next(err);
  }
}

async function createTask(req, res, next) {
  const title = (req.body.title || '').trim();
  const description = req.body.description !== undefined ? String(req.body.description).trim() || null : null;
  const status = req.body.status || 'todo';
  const priority = req.body.priority || 'medium';
  const categoryId = req.body.category_id ? Number(req.body.category_id) : null;
  const startDate = normalizeDatetime(req.body.start_date, '00:00:00') || null;
  const dueDate = normalizeDatetime(req.body.due_date, '23:59:00') || null;
  const tagIds = Array.isArray(req.body.tag_ids)
    ? req.body.tag_ids.map(Number).filter((n) => Number.isInteger(n) && n > 0)
    : [];
  const subtasks = Array.isArray(req.body.subtasks) ? req.body.subtasks : [];
  const remindAt = normalizeDatetime(req.body.remind_at, '09:00:00') || null;
  const reminderChannel = req.body.reminder_channel === 'email' ? 'email' : 'web';

  if (!title || title.length > 255) {
    return res.status(400).json({ message: 'Tiêu đề công việc không được để trống và tối đa 255 ký tự.' });
  }
  if (!VALID_STATUSES.has(status)) {
    return res.status(400).json({ message: 'Trạng thái không hợp lệ.' });
  }
  if (!VALID_PRIORITIES.has(priority)) {
    return res.status(400).json({ message: 'Mức ưu tiên không hợp lệ.' });
  }

  const conn = await pool.getConnection();
  try {
    if (categoryId !== null) {
      const [catRows] = await conn.query(
        'SELECT id FROM categories WHERE id = ? AND user_id = ?',
        [categoryId, req.user.id]
      );
      if (catRows.length === 0) {
        return res.status(400).json({ message: 'Danh mục không tồn tại.' });
      }
    }

    await conn.beginTransaction();

    const [posRows] = await conn.query(
      'SELECT COALESCE(MAX(position), -1) + 1 AS next_pos FROM tasks WHERE user_id = ?',
      [req.user.id]
    );
    const nextPos = posRows[0].next_pos;

    const completedAtExpr = status === 'done' ? 'NOW()' : 'NULL';
    const [insertResult] = await conn.query(
      `INSERT INTO tasks (user_id, category_id, title, description, status, priority, start_date, due_date, completed_at, position)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ${completedAtExpr}, ?)`,
      [req.user.id, categoryId, title, description, status, priority, startDate, dueDate, nextPos]
    );
    const taskId = insertResult.insertId;

    if (tagIds.length > 0) {
      const [validTags] = await conn.query(
        'SELECT id FROM tags WHERE user_id = ? AND id IN (?)',
        [req.user.id, tagIds]
      );
      for (const t of validTags) {
        await conn.query(
          'INSERT IGNORE INTO task_tags (task_id, tag_id) VALUES (?, ?)',
          [taskId, t.id]
        );
      }
    }

    for (const st of subtasks) {
      const stTitle = (typeof st === 'string' ? st : st?.title || '').trim();
      if (stTitle && stTitle.length <= 255) {
        await conn.query(
          'INSERT INTO subtasks (task_id, title, is_done) VALUES (?, ?, ?)',
          [taskId, stTitle, Boolean(st?.is_done)]
        );
      }
    }

    if (remindAt) {
      await conn.query(
        'INSERT INTO reminders (task_id, remind_at, channel) VALUES (?, ?, ?)',
        [taskId, remindAt, reminderChannel]
      );
    }

    await conn.commit();

    const task = await fetchSingleTask(taskId, req.user.id);
    return res.status(201).json({ task });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

async function updateTask(req, res, next) {
  const taskId = Number(req.params.id);
  if (!Number.isInteger(taskId) || taskId <= 0) {
    return res.status(400).json({ message: 'ID công việc không hợp lệ.' });
  }

  const conn = await pool.getConnection();
  try {
    const [existingRows] = await conn.query(
      'SELECT * FROM tasks WHERE id = ? AND user_id = ?',
      [taskId, req.user.id]
    );
    if (existingRows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy công việc.' });
    }
    const existing = existingRows[0];

    const fields = [];
    const params = [];

    if (req.body.title !== undefined) {
      const title = String(req.body.title).trim();
      if (!title || title.length > 255) {
        return res.status(400).json({ message: 'Tiêu đề công việc không được để trống và tối đa 255 ký tự.' });
      }
      fields.push('title = ?');
      params.push(title);
    }

    if (req.body.description !== undefined) {
      fields.push('description = ?');
      params.push(String(req.body.description).trim() || null);
    }

    if (req.body.category_id !== undefined) {
      const catId = req.body.category_id ? Number(req.body.category_id) : null;
      if (catId !== null) {
        const [catRows] = await conn.query(
          'SELECT id FROM categories WHERE id = ? AND user_id = ?',
          [catId, req.user.id]
        );
        if (catRows.length === 0) {
          return res.status(400).json({ message: 'Danh mục không tồn tại.' });
        }
      }
      fields.push('category_id = ?');
      params.push(catId);
    }

    if (req.body.status !== undefined) {
      if (!VALID_STATUSES.has(req.body.status)) {
        return res.status(400).json({ message: 'Trạng thái không hợp lệ.' });
      }
      fields.push('status = ?');
      params.push(req.body.status);
      if (req.body.status === 'done' && existing.status !== 'done') {
        fields.push('completed_at = NOW()');
      } else if (req.body.status !== 'done' && existing.status === 'done') {
        fields.push('completed_at = NULL');
      }
    }

    if (req.body.priority !== undefined) {
      if (!VALID_PRIORITIES.has(req.body.priority)) {
        return res.status(400).json({ message: 'Mức ưu tiên không hợp lệ.' });
      }
      fields.push('priority = ?');
      params.push(req.body.priority);
    }

    if (req.body.start_date !== undefined) {
      fields.push('start_date = ?');
      params.push(normalizeDatetime(req.body.start_date, '00:00:00'));
    }

    if (req.body.due_date !== undefined) {
      fields.push('due_date = ?');
      params.push(normalizeDatetime(req.body.due_date, '23:59:00'));
    }

    if (req.body.is_archived !== undefined) {
      fields.push('is_archived = ?');
      params.push(Boolean(req.body.is_archived));
    }

    if (req.body.position !== undefined && Number.isInteger(Number(req.body.position))) {
      fields.push('position = ?');
      params.push(Number(req.body.position));
    }

    await conn.beginTransaction();

    if (fields.length > 0) {
      params.push(taskId, req.user.id);
      await conn.query(
        `UPDATE tasks SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`,
        params
      );
    }

    if (Array.isArray(req.body.tag_ids)) {
      const tagIds = req.body.tag_ids.map(Number).filter((n) => Number.isInteger(n) && n > 0);
      await conn.query('DELETE FROM task_tags WHERE task_id = ?', [taskId]);
      if (tagIds.length > 0) {
        const [validTags] = await conn.query(
          'SELECT id FROM tags WHERE user_id = ? AND id IN (?)',
          [req.user.id, tagIds]
        );
        for (const t of validTags) {
          await conn.query(
            'INSERT IGNORE INTO task_tags (task_id, tag_id) VALUES (?, ?)',
            [taskId, t.id]
          );
        }
      }
    }

    await conn.commit();

    const task = await fetchSingleTask(taskId, req.user.id);
    return res.json({ task });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

async function updateTaskStatus(req, res, next) {
  try {
    const taskId = Number(req.params.id);
    const { status } = req.body;

    if (!Number.isInteger(taskId) || taskId <= 0) {
      return res.status(400).json({ message: 'ID công việc không hợp lệ.' });
    }
    if (!VALID_STATUSES.has(status)) {
      return res.status(400).json({ message: 'Trạng thái không hợp lệ (todo, in_progress, done).' });
    }

    const completedAtClause = status === 'done' ? 'completed_at = NOW()' : 'completed_at = NULL';
    const [result] = await pool.query(
      `UPDATE tasks SET status = ?, ${completedAtClause} WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
      [status, taskId, req.user.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Không tìm thấy công việc.' });
    }

    const task = await fetchSingleTask(taskId, req.user.id);
    return res.json({ task });
  } catch (err) {
    next(err);
  }
}

async function archiveTask(req, res, next) {
  try {
    const taskId = Number(req.params.id);
    if (!Number.isInteger(taskId) || taskId <= 0) {
      return res.status(400).json({ message: 'ID công việc không hợp lệ.' });
    }

    const [existing] = await pool.query(
      'SELECT is_archived FROM tasks WHERE id = ? AND user_id = ? AND deleted_at IS NULL',
      [taskId, req.user.id]
    );
    if (existing.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy công việc.' });
    }

    const nextArchived =
      req.body.is_archived !== undefined ? Boolean(req.body.is_archived) : !existing[0].is_archived;

    await pool.query(
      'UPDATE tasks SET is_archived = ? WHERE id = ? AND user_id = ?',
      [nextArchived, taskId, req.user.id]
    );

    const task = await fetchSingleTask(taskId, req.user.id);
    return res.json({ task });
  } catch (err) {
    next(err);
  }
}

async function reorderTasks(req, res, next) {
  const orderedIds = Array.isArray(req.body.orderedIds)
    ? req.body.orderedIds.map(Number).filter((n) => Number.isInteger(n) && n > 0)
    : [];

  if (orderedIds.length === 0) {
    return res.status(400).json({ message: 'Danh sách sắp xếp không hợp lệ.' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    for (let i = 0; i < orderedIds.length; i += 1) {
      await conn.query(
        'UPDATE tasks SET position = ? WHERE id = ? AND user_id = ?',
        [i, orderedIds[i], req.user.id]
      );
    }
    await conn.commit();
    return res.json({ message: 'Đã cập nhật thứ tự công việc.' });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

async function deleteTask(req, res, next) {
  try {
    const taskId = Number(req.params.id);
    const permanent = req.query.permanent === 'true';

    if (!Number.isInteger(taskId) || taskId <= 0) {
      return res.status(400).json({ message: 'ID công việc không hợp lệ.' });
    }

    const [rows] = await pool.query(
      'SELECT id, deleted_at FROM tasks WHERE id = ? AND user_id = ?',
      [taskId, req.user.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy công việc.' });
    }

    if (permanent || rows[0].deleted_at !== null) {
      await pool.query('DELETE FROM tasks WHERE id = ? AND user_id = ?', [taskId, req.user.id]);
      return res.json({ message: 'Đã xóa vĩnh viễn công việc.', permanent: true });
    }

    await pool.query(
      'UPDATE tasks SET deleted_at = NOW() WHERE id = ? AND user_id = ?',
      [taskId, req.user.id]
    );
    return res.json({ message: 'Đã chuyển công việc vào thùng rác.', permanent: false });
  } catch (err) {
    next(err);
  }
}

async function restoreTask(req, res, next) {
  try {
    const taskId = Number(req.params.id);
    if (!Number.isInteger(taskId) || taskId <= 0) {
      return res.status(400).json({ message: 'ID công việc không hợp lệ.' });
    }

    const [result] = await pool.query(
      'UPDATE tasks SET deleted_at = NULL WHERE id = ? AND user_id = ? AND deleted_at IS NOT NULL',
      [taskId, req.user.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Không tìm thấy công việc trong thùng rác.' });
    }

    const task = await fetchSingleTask(taskId, req.user.id);
    return res.json({ message: 'Đã khôi phục công việc.', task });
  } catch (err) {
    next(err);
  }
}

async function emptyTrash(req, res, next) {
  try {
    const [result] = await pool.query(
      'DELETE FROM tasks WHERE user_id = ? AND deleted_at IS NOT NULL',
      [req.user.id]
    );
    return res.json({
      message: 'Đã dọn sạch thùng rác.',
      deleted_count: result.affectedRows,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getStats,
  listTasks,
  getTaskById,
  createTask,
  updateTask,
  updateTaskStatus,
  archiveTask,
  reorderTasks,
  deleteTask,
  restoreTask,
  emptyTrash,
  normalizeDatetime,
};
