-- Dữ liệu mẫu cho cơ sở dữ liệu todo_app
-- Tài khoản demo: username = demo | email = demo@todoapp.local | password = 123456
USE todo_app;

INSERT IGNORE INTO users (username, email, password_hash, full_name, is_active)
VALUES (
  'demo',
  'demo@todoapp.local',
  '$2a$10$gFQ3CB.YmiVKDobTrSFgduT8SijQwuwOxcrud83g1692xdPKcINQC',
  'Vũ Mạnh Tuyên',
  TRUE
);

SET @demo_uid = (SELECT id FROM users WHERE username = 'demo' LIMIT 1);

INSERT IGNORE INTO user_settings (user_id, theme, language, timezone)
VALUES (@demo_uid, 'light', 'vi', 'Asia/Ho_Chi_Minh');

INSERT IGNORE INTO categories (user_id, name, color) VALUES
  (@demo_uid, 'Học tập', '#3b82f6'),
  (@demo_uid, 'Đồ án Project I', '#8b5cf6'),
  (@demo_uid, 'Cá nhân', '#10b981'),
  (@demo_uid, 'Quan trọng', '#ef4444');

SET @cat_study   = (SELECT id FROM categories WHERE user_id = @demo_uid AND name = 'Học tập' LIMIT 1);
SET @cat_project = (SELECT id FROM categories WHERE user_id = @demo_uid AND name = 'Đồ án Project I' LIMIT 1);
SET @cat_life    = (SELECT id FROM categories WHERE user_id = @demo_uid AND name = 'Cá nhân' LIMIT 1);

INSERT IGNORE INTO tags (user_id, name) VALUES
  (@demo_uid, 'gấp'),
  (@demo_uid, 'backend'),
  (@demo_uid, 'frontend'),
  (@demo_uid, 'mysql');

SET @tag_urgent   = (SELECT id FROM tags WHERE user_id = @demo_uid AND name = 'gấp' LIMIT 1);
SET @tag_backend  = (SELECT id FROM tags WHERE user_id = @demo_uid AND name = 'backend' LIMIT 1);
SET @tag_frontend = (SELECT id FROM tags WHERE user_id = @demo_uid AND name = 'frontend' LIMIT 1);
SET @tag_mysql    = (SELECT id FROM tags WHERE user_id = @demo_uid AND name = 'mysql' LIMIT 1);

-- Chỉ thêm công việc mẫu nếu tài khoản demo chưa có task nào
INSERT INTO tasks (user_id, category_id, title, description, status, priority, start_date, due_date, completed_at, position)
SELECT @demo_uid, @cat_project, 'Hoàn thiện báo cáo Project I', 'Kiểm tra lại sơ đồ ERD, danh sách API và ảnh chụp màn hình demo.', 'in_progress', 'high', NOW(), DATE_ADD(NOW(), INTERVAL 2 DAY), NULL, 0
WHERE NOT EXISTS (SELECT 1 FROM tasks WHERE user_id = @demo_uid LIMIT 1);

SET @t1 = (SELECT id FROM tasks WHERE user_id = @demo_uid AND title = 'Hoàn thiện báo cáo Project I' LIMIT 1);

INSERT INTO tasks (user_id, category_id, title, description, status, priority, start_date, due_date, completed_at, position)
SELECT @demo_uid, @cat_project, 'Thiết kế CSDL MySQL 8 bảng', 'Tạo file todo_app.sql với đầy đủ khóa ngoại và chỉ mục.', 'done', 'high', DATE_SUB(NOW(), INTERVAL 3 DAY), DATE_SUB(NOW(), INTERVAL 1 DAY), NOW(), 1
WHERE NOT EXISTS (SELECT 1 FROM tasks WHERE user_id = @demo_uid AND title = 'Thiết kế CSDL MySQL 8 bảng');

SET @t2 = (SELECT id FROM tasks WHERE user_id = @demo_uid AND title = 'Thiết kế CSDL MySQL 8 bảng' LIMIT 1);

INSERT INTO tasks (user_id, category_id, title, description, status, priority, start_date, due_date, completed_at, position)
SELECT @demo_uid, @cat_study, 'Ôn tập môn Cơ sở dữ liệu', 'Ôn lại chuẩn hóa 3NF, index và transaction trong MySQL.', 'todo', 'medium', NOW(), DATE_ADD(NOW(), INTERVAL 4 DAY), NULL, 2
WHERE NOT EXISTS (SELECT 1 FROM tasks WHERE user_id = @demo_uid AND title = 'Ôn tập môn Cơ sở dữ liệu');

INSERT INTO tasks (user_id, category_id, title, description, status, priority, start_date, due_date, completed_at, position)
SELECT @demo_uid, @cat_life, 'Chạy bộ 5km cuối tuần', 'Giữ thói quen rèn luyện thể thao buổi sáng.', 'todo', 'low', NULL, DATE_ADD(NOW(), INTERVAL 5 DAY), NULL, 3
WHERE NOT EXISTS (SELECT 1 FROM tasks WHERE user_id = @demo_uid AND title = 'Chạy bộ 5km cuối tuần');

INSERT IGNORE INTO task_tags (task_id, tag_id)
SELECT @t1, @tag_urgent WHERE @t1 IS NOT NULL AND @tag_urgent IS NOT NULL;
INSERT IGNORE INTO task_tags (task_id, tag_id)
SELECT @t1, @tag_frontend WHERE @t1 IS NOT NULL AND @tag_frontend IS NOT NULL;
INSERT IGNORE INTO task_tags (task_id, tag_id)
SELECT @t2, @tag_mysql WHERE @t2 IS NOT NULL AND @tag_mysql IS NOT NULL;
INSERT IGNORE INTO task_tags (task_id, tag_id)
SELECT @t2, @tag_backend WHERE @t2 IS NOT NULL AND @tag_backend IS NOT NULL;

INSERT INTO subtasks (task_id, title, is_done)
SELECT @t1, 'Rà soát lại tài liệu README.md', TRUE
WHERE @t1 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM subtasks WHERE task_id = @t1);

INSERT INTO subtasks (task_id, title, is_done)
SELECT @t1, 'Chuẩn bị slide thuyết trình bảo vệ', FALSE
WHERE @t1 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM subtasks WHERE task_id = @t1 AND title = 'Chuẩn bị slide thuyết trình bảo vệ');

INSERT INTO reminders (task_id, remind_at, channel, is_sent)
SELECT @t1, DATE_ADD(NOW(), INTERVAL 1 DAY), 'web', FALSE
WHERE @t1 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM reminders WHERE task_id = @t1);
