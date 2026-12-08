const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const { JWT_SECRET } = require('../middleware/auth');

const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

function signToken(user) {
  return jwt.sign(
    { id: user.id, username: user.username, email: user.email },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

function sanitizeUser(row) {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    full_name: row.full_name,
    avatar_url: row.avatar_url,
    is_active: Boolean(row.is_active),
    last_login_at: row.last_login_at,
    created_at: row.created_at,
  };
}

async function ensureUserSettings(userId) {
  const [rows] = await pool.query(
    'SELECT user_id, theme, language, timezone FROM user_settings WHERE user_id = ?',
    [userId]
  );
  if (rows.length > 0) return rows[0];

  await pool.query(
    'INSERT IGNORE INTO user_settings (user_id, theme, language, timezone) VALUES (?, ?, ?, ?)',
    [userId, 'light', 'vi', 'Asia/Ho_Chi_Minh']
  );
  const [created] = await pool.query(
    'SELECT user_id, theme, language, timezone FROM user_settings WHERE user_id = ?',
    [userId]
  );
  return created[0];
}

async function register(req, res, next) {
  const username = (req.body.username || '').trim();
  const email = (req.body.email || '').trim().toLowerCase();
  const password = req.body.password || '';
  const fullName = (req.body.full_name || '').trim() || null;

  if (!username || username.length < 3 || username.length > 50) {
    return res.status(400).json({ message: 'Tên đăng nhập phải từ 3 đến 50 ký tự.' });
  }
  if (!/^[a-zA-Z0-9._-]+$/.test(username)) {
    return res.status(400).json({
      message: 'Tên đăng nhập chỉ được chứa chữ cái, số, dấu chấm, gạch ngang và gạch dưới.',
    });
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 100) {
    return res.status(400).json({ message: 'Địa chỉ email không hợp lệ.' });
  }
  if (!password || password.length < 6) {
    return res.status(400).json({ message: 'Mật khẩu phải có ít nhất 6 ký tự.' });
  }

  const conn = await pool.getConnection();
  try {
    const [existing] = await conn.query(
      'SELECT id, username, email FROM users WHERE username = ? OR email = ? LIMIT 1',
      [username, email]
    );
    if (existing.length > 0) {
      const dup = existing[0];
      if (dup.username.toLowerCase() === username.toLowerCase()) {
        return res.status(409).json({ message: 'Tên đăng nhập đã được sử dụng.' });
      }
      return res.status(409).json({ message: 'Email đã được đăng ký.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    await conn.beginTransaction();

    const [insertResult] = await conn.query(
      `INSERT INTO users (username, email, password_hash, full_name, last_login_at)
       VALUES (?, ?, ?, ?, NOW())`,
      [username, email, passwordHash, fullName]
    );
    const userId = insertResult.insertId;

    await conn.query(
      `INSERT INTO user_settings (user_id, theme, language, timezone)
       VALUES (?, 'light', 'vi', 'Asia/Ho_Chi_Minh')`,
      [userId]
    );

    const starterCategories = [
      ['Học tập', '#3b82f6'],
      ['Công việc', '#8b5cf6'],
      ['Cá nhân', '#10b981'],
      ['Quan trọng', '#ef4444'],
    ];
    for (const [name, color] of starterCategories) {
      await conn.query(
        'INSERT INTO categories (user_id, name, color) VALUES (?, ?, ?)',
        [userId, name, color]
      );
    }

    const starterTags = ['gấp', 'project', 'hàng ngày'];
    for (const tagName of starterTags) {
      await conn.query(
        'INSERT INTO tags (user_id, name) VALUES (?, ?)',
        [userId, tagName]
      );
    }

    await conn.commit();

    const [userRows] = await conn.query(
      `SELECT id, username, email, full_name, avatar_url, is_active, last_login_at, created_at
       FROM users WHERE id = ?`,
      [userId]
    );
    const user = sanitizeUser(userRows[0]);
    const settings = await ensureUserSettings(userId);
    const token = signToken(user);

    return res.status(201).json({
      message: 'Đăng ký thành công.',
      token,
      user,
      settings,
    });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

async function login(req, res, next) {
  try {
    const identifier = (req.body.identifier || req.body.username || req.body.email || '').trim();
    const password = req.body.password || '';

    if (!identifier || !password) {
      return res.status(400).json({ message: 'Vui lòng nhập tên đăng nhập/email và mật khẩu.' });
    }

    const [rows] = await pool.query(
      `SELECT id, username, email, password_hash, full_name, avatar_url, is_active, last_login_at, created_at
       FROM users WHERE username = ? OR email = ? LIMIT 1`,
      [identifier, identifier.toLowerCase()]
    );

    if (rows.length === 0) {
      return res.status(401).json({ message: 'Thông tin đăng nhập không chính xác.' });
    }

    const userRow = rows[0];
    if (!userRow.is_active) {
      return res.status(403).json({ message: 'Tài khoản này đã bị vô hiệu hóa.' });
    }

    const match = await bcrypt.compare(password, userRow.password_hash);
    if (!match) {
      return res.status(401).json({ message: 'Thông tin đăng nhập không chính xác.' });
    }

    await pool.query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [userRow.id]);

    const [updatedRows] = await pool.query(
      `SELECT id, username, email, full_name, avatar_url, is_active, last_login_at, created_at
       FROM users WHERE id = ?`,
      [userRow.id]
    );
    const user = sanitizeUser(updatedRows[0]);
    const settings = await ensureUserSettings(user.id);
    const token = signToken(user);

    return res.json({
      message: 'Đăng nhập thành công.',
      token,
      user,
      settings,
    });
  } catch (err) {
    next(err);
  }
}

async function getProfile(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT id, username, email, full_name, avatar_url, is_active, last_login_at, created_at
       FROM users WHERE id = ?`,
      [req.user.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy người dùng.' });
    }
    const settings = await ensureUserSettings(req.user.id);
    return res.json({
      user: sanitizeUser(rows[0]),
      settings,
    });
  } catch (err) {
    next(err);
  }
}

async function updateProfile(req, res, next) {
  try {
    const fullName = req.body.full_name !== undefined ? String(req.body.full_name).trim() || null : undefined;
    const avatarUrl = req.body.avatar_url !== undefined ? String(req.body.avatar_url).trim() || null : undefined;

    if (fullName !== undefined && fullName && fullName.length > 100) {
      return res.status(400).json({ message: 'Họ tên tối đa 100 ký tự.' });
    }
    if (avatarUrl !== undefined && avatarUrl && avatarUrl.length > 255) {
      return res.status(400).json({ message: 'Đường dẫn ảnh đại diện tối đa 255 ký tự.' });
    }

    const fields = [];
    const params = [];
    if (fullName !== undefined) {
      fields.push('full_name = ?');
      params.push(fullName);
    }
    if (avatarUrl !== undefined) {
      fields.push('avatar_url = ?');
      params.push(avatarUrl);
    }

    if (fields.length > 0) {
      params.push(req.user.id);
      await pool.query(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, params);
    }

    const [rows] = await pool.query(
      `SELECT id, username, email, full_name, avatar_url, is_active, last_login_at, created_at
       FROM users WHERE id = ?`,
      [req.user.id]
    );
    return res.json({
      message: 'Đã cập nhật thông tin cá nhân.',
      user: sanitizeUser(rows[0]),
    });
  } catch (err) {
    next(err);
  }
}

async function changePassword(req, res, next) {
  try {
    const currentPassword = req.body.current_password || '';
    const newPassword = req.body.new_password || '';

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Vui lòng nhập đầy đủ mật khẩu hiện tại và mật khẩu mới.' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'Mật khẩu mới phải có ít nhất 6 ký tự.' });
    }

    const [rows] = await pool.query('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy người dùng.' });
    }

    const ok = await bcrypt.compare(currentPassword, rows[0].password_hash);
    if (!ok) {
      return res.status(400).json({ message: 'Mật khẩu hiện tại không đúng.' });
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, req.user.id]);

    return res.json({ message: 'Đổi mật khẩu thành công.' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  register,
  login,
  getProfile,
  updateProfile,
  changePassword,
};
