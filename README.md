# 📝 ToDo List Web App
 
Ứng dụng web quản lý công việc cá nhân. Người dùng có thể tạo, theo dõi và hoàn thành công việc hằng ngày một cách đơn giản, trực quan.
 
---
 
## 📌 Mục lục
 
1. [Giới thiệu](#-giới-thiệu)
2. [Chức năng](#-chức-năng)
3. [Công nghệ sử dụng](#-công-nghệ-sử-dụng)
4. [Cấu trúc thư mục](#-cấu-trúc-thư-mục)
5. [Thiết kế cơ sở dữ liệu](#-thiết-kế-cơ-sở-dữ-liệu)
6. [Cài đặt và chạy dự án](#-cài-đặt-và-chạy-dự-án)
7. [API](#-api)
8. [Kế hoạch thực hiện](#-kế-hoạch-thực-hiện)
9. [Hướng phát triển](#-hướng-phát-triển)
10. [Tác giả](#-tác-giả)
 
---
 
## 📖 Giới thiệu
 
**ToDo List Web App** giúp người dùng quản lý công việc: thêm việc mới, đặt hạn chót, phân loại, đánh dấu hoàn thành và theo dõi tiến độ.
 
**Mục tiêu của dự án:**
- Áp dụng kiến thức lập trình web và cơ sở dữ liệu vào một sản phẩm hoàn chỉnh.
- Xây dựng ứng dụng theo mô hình client – server với API và cơ sở dữ liệu MySQL.
- Rèn luyện kỹ năng thiết kế CSDL, làm việc với Git và viết tài liệu.
 
---
 
## ✨ Chức năng
 
### Chức năng chính (MVP)
- [x] Thêm công việc mới
- [x] Xem danh sách công việc (chế độ Danh sách & Bảng Kanban kéo thả)
- [x] Sửa công việc
- [x] Xóa công việc (xóa mềm vào Thùng rác, khôi phục & xóa vĩnh viễn)
- [x] Đánh dấu hoàn thành / chưa hoàn thành (`todo`, `in_progress`, `done`)

### Chức năng bổ sung
- [x] Đặt hạn chót (deadline), ngày bắt đầu và mức độ ưu tiên
- [x] Phân loại công việc theo danh mục (category) có màu sắc
- [x] Quản lý công việc con (subtasks), nhãn (tags) và lưu trữ (archive)
- [x] Lọc theo trạng thái, danh mục, nhãn, ưu tiên, hôm nay / 7 ngày tới / quá hạn
- [x] Tìm kiếm công việc
- [x] Sắp xếp theo hạn chót / mức ưu tiên / kéo thả thủ công (`position`)
- [x] Đăng ký, đăng nhập (JWT + mã hóa mật khẩu bcrypt) và cập nhật hồ sơ
- [x] Lịch nhắc việc (reminders) & cài đặt cá nhân (giao diện Sáng/Tối, ngôn ngữ Việt/Anh, múi giờ)
 
 
---
 
## 🛠 Công nghệ sử dụng
 
| Thành phần | Công nghệ |
|------------|-----------|
| Frontend | HTML, CSS, JavaScript |
| Backend | Node.js, Express |
| Cơ sở dữ liệu | MySQL |
| Công cụ | VS Code, Git/GitHub |
 
---
 
## 📂 Cấu trúc thư mục
 
```
ToDoList/
├── backend/
│   ├── config/          # Cấu hình kết nối database (db.js)
│   ├── middleware/      # Xác thực JWT (auth.js)
│   ├── controllers/     # Xử lý logic (auth, task, subtask, category, tag, reminder, settings)
│   ├── routes/          # Định nghĩa API RESTful
│   ├── .env.example     # Mẫu biến môi trường
│   ├── package.json
│   └── server.js        # Điểm khởi chạy server & phục vụ frontend
├── frontend/
│   ├── css/
│   │   └── style.css
│   ├── js/
│   │   ├── api.js
│   │   ├── auth.js
│   │   └── app.js
│   └── index.html
├── database/
│   ├── todo_app.sql     # Script tạo CSDL và 8 bảng
│   └── seed.sql         # Dữ liệu mẫu (tài khoản demo / 123456)
└── README.md
```
 
---
 
## 🗄 Thiết kế cơ sở dữ liệu
 
Cơ sở dữ liệu **`todo_app`** (MySQL, InnoDB, `utf8mb4_unicode_ci`) gồm 8 bảng:
 
| Bảng | Vai trò |
|------|---------|
| `users` | Thông tin tài khoản người dùng |
| `categories` | Danh mục công việc của từng người dùng |
| `tasks` | Công việc chính |
| `subtasks` | Công việc con thuộc một task |
| `tags` | Nhãn do người dùng tạo |
| `task_tags` | Bảng nối task – tag (quan hệ n–n) |
| `reminders` | Lịch nhắc việc |
| `user_settings` | Cài đặt cá nhân (giao diện, ngôn ngữ, múi giờ) |
 
### `users`
| Cột | Kiểu | Mô tả |
|-----|------|-------|
| id | INT UNSIGNED, PK, AUTO_INCREMENT | Mã người dùng |
| username | VARCHAR(50), UNIQUE, NOT NULL | Tên đăng nhập |
| email | VARCHAR(100), UNIQUE, NOT NULL | Email |
| password_hash | VARCHAR(255), NOT NULL | Mật khẩu đã mã hóa |
| full_name | VARCHAR(100), NULL | Họ tên |
| avatar_url | VARCHAR(255), NULL | Ảnh đại diện |
| is_active | BOOLEAN, mặc định TRUE | Tài khoản còn hoạt động |
| last_login_at | DATETIME, NULL | Lần đăng nhập gần nhất |
| created_at | DATETIME, mặc định thời điểm hiện tại | Ngày tạo |
 
### `categories`
| Cột | Kiểu | Mô tả |
|-----|------|-------|
| id | INT UNSIGNED, PK, AUTO_INCREMENT | Mã danh mục |
| user_id | INT UNSIGNED, FK → users.id (CASCADE) | Chủ sở hữu |
| name | VARCHAR(100), NOT NULL | Tên danh mục |
| color | CHAR(7), mặc định `#3498db` | Màu hiển thị |
| created_at | DATETIME | Ngày tạo |
 
Ràng buộc: `UNIQUE (user_id, name)` – mỗi người dùng không có hai danh mục trùng tên.
 
### `tasks`
| Cột | Kiểu | Mô tả |
|-----|------|-------|
| id | INT UNSIGNED, PK, AUTO_INCREMENT | Mã công việc |
| user_id | INT UNSIGNED, FK → users.id (CASCADE) | Chủ sở hữu |
| category_id | INT UNSIGNED, FK → categories.id (SET NULL), NULL | Danh mục |
| title | VARCHAR(255), NOT NULL | Tiêu đề |
| description | TEXT, NULL | Mô tả chi tiết |
| status | ENUM('todo','in_progress','done'), mặc định `todo` | Trạng thái |
| priority | ENUM('low','medium','high'), mặc định `medium` | Mức ưu tiên |
| start_date | DATETIME, NULL | Thời điểm bắt đầu |
| due_date | DATETIME, NULL | Hạn chót |
| completed_at | DATETIME, NULL | Thời điểm hoàn thành |
| position | INT, mặc định 0 | Thứ tự sắp xếp thủ công |
| is_archived | BOOLEAN, mặc định FALSE | Đã lưu trữ |
| deleted_at | DATETIME, NULL | Thời điểm xóa mềm (NULL = chưa xóa) |
| created_at | DATETIME | Ngày tạo |
| updated_at | DATETIME, tự cập nhật | Ngày cập nhật gần nhất |
 
Chỉ mục: `idx_user_status (user_id, status)` và `idx_due_date (due_date)`.
 
### `subtasks`
| Cột | Kiểu | Mô tả |
|-----|------|-------|
| id | INT UNSIGNED, PK, AUTO_INCREMENT | Mã công việc con |
| task_id | INT UNSIGNED, FK → tasks.id (CASCADE) | Công việc cha |
| title | VARCHAR(255), NOT NULL | Tiêu đề |
| is_done | BOOLEAN, mặc định FALSE | Đã hoàn thành |
| created_at | DATETIME | Ngày tạo |
 
### `tags`
| Cột | Kiểu | Mô tả |
|-----|------|-------|
| id | INT UNSIGNED, PK, AUTO_INCREMENT | Mã nhãn |
| user_id | INT UNSIGNED, FK → users.id (CASCADE) | Chủ sở hữu |
| name | VARCHAR(50), NOT NULL | Tên nhãn |
 
Ràng buộc: `UNIQUE (user_id, name)`.
 
### `task_tags`
| Cột | Kiểu | Mô tả |
|-----|------|-------|
| task_id | INT UNSIGNED, FK → tasks.id (CASCADE) | Công việc |
| tag_id | INT UNSIGNED, FK → tags.id (CASCADE) | Nhãn |
 
Khóa chính kép: `(task_id, tag_id)`.
 
### `reminders`
| Cột | Kiểu | Mô tả |
|-----|------|-------|
| id | INT UNSIGNED, PK, AUTO_INCREMENT | Mã nhắc việc |
| task_id | INT UNSIGNED, FK → tasks.id (CASCADE) | Công việc cần nhắc |
| remind_at | DATETIME, NOT NULL | Thời điểm nhắc |
| channel | ENUM('web','email'), mặc định `web` | Kênh nhắc |
| is_sent | BOOLEAN, mặc định FALSE | Đã gửi chưa |
 
Chỉ mục: `idx_remind (is_sent, remind_at)`.
 
### `user_settings`
| Cột | Kiểu | Mô tả |
|-----|------|-------|
| user_id | INT UNSIGNED, PK, FK → users.id (CASCADE) | Người dùng (quan hệ 1–1) |
| theme | ENUM('light','dark'), mặc định `light` | Giao diện |
| language | VARCHAR(5), mặc định `vi` | Ngôn ngữ |
| timezone | VARCHAR(50), mặc định `Asia/Ho_Chi_Minh` | Múi giờ |
 
### Quan hệ giữa các bảng
- `users` 1–N `categories`, `tasks`, `tags`
- `users` 1–1 `user_settings`
- `categories` 1–N `tasks` (xóa danh mục thì `tasks.category_id` được đặt về NULL)
- `tasks` 1–N `subtasks`, `reminders`
- `tasks` N–N `tags` thông qua `task_tags`
- Xóa một `user` sẽ xóa theo toàn bộ dữ liệu liên quan (`ON DELETE CASCADE`)
 
![alt text](todolist.png)
 
---
 
## 🚀 Cài đặt và chạy dự án
 
### Yêu cầu
- [Node.js](https://nodejs.org/) (phiên bản 18 trở lên)
- [MySQL Server](https://dev.mysql.com/downloads/) và MySQL Workbench
- Git
 
### Các bước
 
**1. Clone dự án**
```bash
git clone https://github.com/TuyenVMt/ToDo-List
cd todo-app
```
 
**2. Tạo cơ sở dữ liệu**

Mở MySQL Workbench (hoặc MySQL CLI), chạy file `database/todo_app.sql` để tạo database `todo_app` và 8 bảng.
*(Tùy chọn)* Chạy thêm file `database/seed.sql` để tạo dữ liệu mẫu với tài khoản demo: `demo` / `123456`.

**3. Cấu hình môi trường**

Sao chép `backend/.env.example` thành `backend/.env` và cập nhật thông tin kết nối MySQL của bạn:
```env
PORT=3000
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=mat_khau_cua_ban
DB_NAME=todo_app
JWT_SECRET=chuoi_bi_mat_cua_ban
JWT_EXPIRES_IN=7d
```
 
**4. Cài đặt thư viện và chạy server**
```bash
cd backend
npm install
npm start
```
 
**5. Mở ứng dụng**
 
Truy cập: `http://localhost:3000`
 
---
 
## 🔌 API
 
| Phương thức | Đường dẫn | Mô tả |
|-------------|-----------|-------|
| POST | `/api/auth/register` | Đăng ký tài khoản mới |
| POST | `/api/auth/login` | Đăng nhập, trả về JWT |
| GET | `/api/auth/me` | Lấy thông tin người dùng & cài đặt |
| PUT | `/api/auth/profile` | Cập nhật họ tên, ảnh đại diện |
| PUT | `/api/auth/password` | Đổi mật khẩu |
| GET | `/api/tasks` | Lấy danh sách công việc (hỗ trợ lọc, tìm kiếm, sắp xếp) |
| GET | `/api/tasks/stats` | Thống kê số lượng công việc theo từng chế độ xem |
| POST | `/api/tasks` | Thêm công việc mới |
| PUT | `/api/tasks/:id` | Cập nhật công việc |
| PATCH | `/api/tasks/:id/status` | Đổi trạng thái (`todo`, `in_progress`, `done`) |
| PATCH | `/api/tasks/:id/archive` | Lưu trữ / bỏ lưu trữ |
| PATCH | `/api/tasks/:id/restore` | Khôi phục công việc từ thùng rác |
| PATCH | `/api/tasks/reorder` | Cập nhật thứ tự sắp xếp kéo thả (`position`) |
| DELETE | `/api/tasks/:id` | Xóa mềm (`?permanent=true` để xóa vĩnh viễn) |
| POST/PUT/DELETE | `/api/tasks/:taskId/subtasks` | Quản lý công việc con |
| GET/POST/PUT/DELETE | `/api/categories` | Quản lý danh mục |
| GET/POST/PUT/DELETE | `/api/tags` | Quản lý nhãn |
| GET/POST/PATCH/DELETE | `/api/reminders` | Quản lý lịch nhắc việc & lấy nhắc đến hạn (`/due`) |
| GET/PUT | `/api/settings` | Lấy / cập nhật cài đặt cá nhân (`theme`, `language`, `timezone`) |
 
**Ví dụ tạo công việc:**
```json
POST /api/tasks
{
  "title": "Báo cáo Project I",
  "description": "Hoàn thành phần thiết kế CSDL",
  "priority": "high",
  "due_date": "2026-12-22"
}
```
 
---
 
## 🗓 Kế hoạch thực hiện
 
| Giai đoạn | Nội dung | Trạng thái |
|-----------|----------|------------|
| 1 | Xác định phạm vi, chọn công nghệ | ✅ |
| 2 | Thiết kế cơ sở dữ liệu (ERD) | ✅ |
| 3 | Thiết kế giao diện | ✅ |
| 4 | Xây dựng Backend API | ✅ |
| 5 | Xây dựng Frontend | ✅ |
| 6 | Chức năng nâng cao | ✅ |
| 7 | Kiểm thử và sửa lỗi | ✅ |
| 8 | Viết báo cáo, chuẩn bị demo | ⬜ |
 
---
 
## 🔮 Hướng phát triển
 
- Thông báo nhắc nhở khi công việc sắp đến hạn
- Giao diện tối (dark mode)
- Triển khai lên hosting để truy cập trực tuyến
- Ứng dụng di động
 
---
 
## 👤 Tác giả
 
- **Họ tên:** Vũ Mạnh Tuyên
- **MSSV:** 202416644
- **Lớp / Môn học:** Project I
- **Giảng viên hướng dẫn:** Nông Đức Huy
 