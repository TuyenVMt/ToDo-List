const { pool } = require('../config/db');

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

async function listCategories(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT c.id, c.user_id, c.name, c.color, c.created_at,
              COUNT(t.id) AS task_count
       FROM categories c
       LEFT JOIN tasks t
         ON t.category_id = c.id
        AND t.deleted_at IS NULL
        AND t.is_archived = FALSE
       WHERE c.user_id = ?
       GROUP BY c.id
       ORDER BY c.created_at ASC, c.id ASC`,
      [req.user.id]
    );
    return res.json({ categories: rows });
  } catch (err) {
    next(err);
  }
}

async function createCategory(req, res, next) {
  try {
    const name = (req.body.name || '').trim();
    const color = (req.body.color || '#3498db').trim();

    if (!name || name.length > 100) {
      return res.status(400).json({ message: 'Tên danh mục không được để trống và tối đa 100 ký tự.' });
    }
    if (!HEX_COLOR_RE.test(color)) {
      return res.status(400).json({ message: 'Mã màu phải có định dạng hex (#RRGGBB).' });
    }

    const [result] = await pool.query(
      'INSERT INTO categories (user_id, name, color) VALUES (?, ?, ?)',
      [req.user.id, name, color]
    );

    const [rows] = await pool.query(
      'SELECT id, user_id, name, color, created_at, 0 AS task_count FROM categories WHERE id = ?',
      [result.insertId]
    );
    return res.status(201).json({ category: rows[0] });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Danh mục này đã tồn tại.' });
    }
    next(err);
  }
}

async function updateCategory(req, res, next) {
  try {
    const categoryId = Number(req.params.id);
    if (!Number.isInteger(categoryId) || categoryId <= 0) {
      return res.status(400).json({ message: 'ID danh mục không hợp lệ.' });
    }

    const name = req.body.name !== undefined ? String(req.body.name).trim() : undefined;
    const color = req.body.color !== undefined ? String(req.body.color).trim() : undefined;

    const fields = [];
    const params = [];

    if (name !== undefined) {
      if (!name || name.length > 100) {
        return res.status(400).json({ message: 'Tên danh mục không được để trống và tối đa 100 ký tự.' });
      }
      fields.push('name = ?');
      params.push(name);
    }
    if (color !== undefined) {
      if (!HEX_COLOR_RE.test(color)) {
        return res.status(400).json({ message: 'Mã màu phải có định dạng hex (#RRGGBB).' });
      }
      fields.push('color = ?');
      params.push(color);
    }

    if (fields.length === 0) {
      return res.status(400).json({ message: 'Không có dữ liệu để cập nhật.' });
    }

    params.push(categoryId, req.user.id);
    const [result] = await pool.query(
      `UPDATE categories SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`,
      params
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Không tìm thấy danh mục.' });
    }

    const [rows] = await pool.query(
      `SELECT c.id, c.user_id, c.name, c.color, c.created_at,
              COUNT(t.id) AS task_count
       FROM categories c
       LEFT JOIN tasks t
         ON t.category_id = c.id
        AND t.deleted_at IS NULL
        AND t.is_archived = FALSE
       WHERE c.id = ? AND c.user_id = ?
       GROUP BY c.id`,
      [categoryId, req.user.id]
    );
    return res.json({ category: rows[0] });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Tên danh mục này đã tồn tại.' });
    }
    next(err);
  }
}

async function deleteCategory(req, res, next) {
  try {
    const categoryId = Number(req.params.id);
    if (!Number.isInteger(categoryId) || categoryId <= 0) {
      return res.status(400).json({ message: 'ID danh mục không hợp lệ.' });
    }

    const [result] = await pool.query(
      'DELETE FROM categories WHERE id = ? AND user_id = ?',
      [categoryId, req.user.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Không tìm thấy danh mục.' });
    }

    return res.json({ message: 'Đã xóa danh mục.' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
};
