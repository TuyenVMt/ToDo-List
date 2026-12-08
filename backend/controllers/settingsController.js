const { pool } = require('../config/db');

const VALID_THEMES = new Set(['light', 'dark']);
const VALID_LANGUAGES = new Set(['vi', 'en']);

async function getSettings(req, res, next) {
  try {
    const [rows] = await pool.query(
      'SELECT user_id, theme, language, timezone FROM user_settings WHERE user_id = ?',
      [req.user.id]
    );
    if (rows.length === 0) {
      await pool.query(
        'INSERT IGNORE INTO user_settings (user_id, theme, language, timezone) VALUES (?, ?, ?, ?)',
        [req.user.id, 'light', 'vi', 'Asia/Ho_Chi_Minh']
      );
      return res.json({
        settings: {
          user_id: req.user.id,
          theme: 'light',
          language: 'vi',
          timezone: 'Asia/Ho_Chi_Minh',
        },
      });
    }
    return res.json({ settings: rows[0] });
  } catch (err) {
    next(err);
  }
}

async function updateSettings(req, res, next) {
  try {
    const fields = [];
    const params = [];

    if (req.body.theme !== undefined) {
      if (!VALID_THEMES.has(req.body.theme)) {
        return res.status(400).json({ message: 'Giao diện chỉ hỗ trợ light hoặc dark.' });
      }
      fields.push('theme = ?');
      params.push(req.body.theme);
    }

    if (req.body.language !== undefined) {
      if (!VALID_LANGUAGES.has(req.body.language)) {
        return res.status(400).json({ message: 'Ngôn ngữ chỉ hỗ trợ vi hoặc en.' });
      }
      fields.push('language = ?');
      params.push(req.body.language);
    }

    if (req.body.timezone !== undefined) {
      const tz = String(req.body.timezone).trim();
      if (!tz || tz.length > 50) {
        return res.status(400).json({ message: 'Múi giờ không hợp lệ.' });
      }
      fields.push('timezone = ?');
      params.push(tz);
    }

    await pool.query(
      'INSERT IGNORE INTO user_settings (user_id, theme, language, timezone) VALUES (?, ?, ?, ?)',
      [req.user.id, 'light', 'vi', 'Asia/Ho_Chi_Minh']
    );

    if (fields.length > 0) {
      params.push(req.user.id);
      await pool.query(
        `UPDATE user_settings SET ${fields.join(', ')} WHERE user_id = ?`,
        params
      );
    }

    const [rows] = await pool.query(
      'SELECT user_id, theme, language, timezone FROM user_settings WHERE user_id = ?',
      [req.user.id]
    );
    return res.json({
      message: 'Đã lưu cài đặt cá nhân.',
      settings: rows[0],
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getSettings,
  updateSettings,
};
