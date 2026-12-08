const { pool } = require('../config/db');

async function listTags(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT tg.id, tg.user_id, tg.name,
              COUNT(t.id) AS task_count
       FROM tags tg
       LEFT JOIN task_tags tt ON tt.tag_id = tg.id
       LEFT JOIN tasks t
         ON t.id = tt.task_id
        AND t.deleted_at IS NULL
        AND t.is_archived = FALSE
       WHERE tg.user_id = ?
       GROUP BY tg.id
       ORDER BY tg.name ASC`,
      [req.user.id]
    );
    return res.json({ tags: rows });
  } catch (err) {
    next(err);
  }
}

async function createTag(req, res, next) {
  try {
    const name = (req.body.name || '').trim();
    if (!name || name.length > 50) {
      return res.status(400).json({ message: 'Tên nhãn không được để trống và tối đa 50 ký tự.' });
    }

    const [result] = await pool.query(
      'INSERT INTO tags (user_id, name) VALUES (?, ?)',
      [req.user.id, name]
    );
    return res.status(201).json({
      tag: {
        id: result.insertId,
        user_id: req.user.id,
        name,
        task_count: 0,
      },
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Nhãn này đã tồn tại.' });
    }
    next(err);
  }
}

async function updateTag(req, res, next) {
  try {
    const tagId = Number(req.params.id);
    const name = (req.body.name || '').trim();
    if (!Number.isInteger(tagId) || tagId <= 0) {
      return res.status(400).json({ message: 'ID nhãn không hợp lệ.' });
    }
    if (!name || name.length > 50) {
      return res.status(400).json({ message: 'Tên nhãn không được để trống và tối đa 50 ký tự.' });
    }

    const [result] = await pool.query(
      'UPDATE tags SET name = ? WHERE id = ? AND user_id = ?',
      [name, tagId, req.user.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Không tìm thấy nhãn.' });
    }
    return res.json({ tag: { id: tagId, user_id: req.user.id, name } });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Nhãn này đã tồn tại.' });
    }
    next(err);
  }
}

async function deleteTag(req, res, next) {
  try {
    const tagId = Number(req.params.id);
    if (!Number.isInteger(tagId) || tagId <= 0) {
      return res.status(400).json({ message: 'ID nhãn không hợp lệ.' });
    }

    const [result] = await pool.query(
      'DELETE FROM tags WHERE id = ? AND user_id = ?',
      [tagId, req.user.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Không tìm thấy nhãn.' });
    }
    return res.json({ message: 'Đã xóa nhãn.' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listTags,
  createTag,
  updateTag,
  deleteTag,
};
