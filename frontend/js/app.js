/* Main ToDo List Application */
(() => {
  const I18N = {
    vi: {
      nav_all: 'Tất cả công việc',
      nav_today: 'Hôm nay',
      nav_upcoming: '7 ngày tới',
      nav_overdue: 'Quá hạn',
      nav_archived: 'Lưu trữ',
      nav_trash: 'Thùng rác',
      section_categories: 'Danh mục',
      section_tags: 'Nhãn (Tags)',
      btn_new_task: 'Thêm việc',
      stat_total: 'Tổng công việc',
      stat_todo: 'Cần làm',
      stat_in_progress: 'Đang làm',
      stat_done: 'Hoàn thành',
      auth_tagline: 'Quản lý công việc thông minh, rõ ràng và hiệu quả mỗi ngày.',
      status_todo: 'Cần làm',
      status_in_progress: 'Đang làm',
      status_done: 'Hoàn thành',
      priority_high: 'Cao',
      priority_medium: 'Trung bình',
      priority_low: 'Thấp',
      empty_title: 'Chưa có công việc nào',
      empty_desc: 'Hãy thêm công việc mới để bắt đầu theo dõi tiến độ của bạn.',
      empty_trash_desc: 'Thùng rác hiện đang trống.',
      empty_archived_desc: 'Chưa có công việc nào được lưu trữ.',
    },
    en: {
      nav_all: 'All Tasks',
      nav_today: 'Today',
      nav_upcoming: 'Next 7 Days',
      nav_overdue: 'Overdue',
      nav_archived: 'Archived',
      nav_trash: 'Trash',
      section_categories: 'Categories',
      section_tags: 'Tags',
      btn_new_task: 'New Task',
      stat_total: 'Total Tasks',
      stat_todo: 'To Do',
      stat_in_progress: 'In Progress',
      stat_done: 'Completed',
      auth_tagline: 'Organize your daily tasks clearly and effortlessly.',
      status_todo: 'To Do',
      status_in_progress: 'In Progress',
      status_done: 'Done',
      priority_high: 'High',
      priority_medium: 'Medium',
      priority_low: 'Low',
      empty_title: 'No tasks found',
      empty_desc: 'Add a new task to start tracking your progress.',
      empty_trash_desc: 'Your trash is empty.',
      empty_archived_desc: 'No archived tasks yet.',
    },
  };

  const state = {
    user: null,
    settings: { theme: 'light', language: 'vi', timezone: 'Asia/Ho_Chi_Minh' },
    view: 'all',
    layout: 'list', // 'list' | 'board'
    filters: {
      status: '',
      priority: '',
      category_id: '',
      tag_id: '',
      search: '',
      sort: 'position',
    },
    stats: { all: 0, todo: 0, in_progress: 0, done: 0, today: 0, upcoming: 0, overdue: 0, archived: 0, trash: 0 },
    categories: [],
    tags: [],
    tasks: [],
    editingTask: null,
    selectedModalTagIds: new Set(),
    shownReminderIds: new Set(),
    reminderTimer: null,
    dragTaskId: null,
  };

  // ==================== HELPERS ====================
  function t(key) {
    const lang = state.settings.language === 'en' ? 'en' : 'vi';
    return (I18N[lang] && I18N[lang][key]) || I18N.vi[key] || key;
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function toDatetimeLocalValue(mysqlDatetime) {
    if (!mysqlDatetime) return '';
    const s = String(mysqlDatetime).replace(' ', 'T');
    return s.length >= 16 ? s.slice(0, 16) : s;
  }

  function formatDisplayDate(mysqlDatetime) {
    if (!mysqlDatetime) return '';
    const iso = String(mysqlDatetime).replace(' ', 'T');
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return mysqlDatetime;
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function isOverdue(task) {
    if (!task.due_date || task.status === 'done') return false;
    const due = new Date(String(task.due_date).replace(' ', 'T'));
    return !Number.isNaN(due.getTime()) && due.getTime() < Date.now();
  }

  function isToday(mysqlDatetime) {
    if (!mysqlDatetime) return false;
    const d = new Date(String(mysqlDatetime).replace(' ', 'T'));
    if (Number.isNaN(d.getTime())) return false;
    const now = new Date();
    return (
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate()
    );
  }

  function showToast(message, type = 'info', duration = 3500) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <div>${escapeHtml(message)}</div>
      <button type="button" class="icon-btn-sm" aria-label="Đóng">&times;</button>
    `;
    toast.querySelector('button').addEventListener('click', () => toast.remove());
    container.appendChild(toast);
    if (duration > 0) {
      setTimeout(() => toast.remove(), duration);
    }
    return toast;
  }

  function openModal(id) {
    document.getElementById(id).classList.remove('hidden');
  }

  function closeModal(id) {
    document.getElementById(id).classList.add('hidden');
  }

  // ==================== THEME & LANGUAGE ====================
  function applySettings(settings) {
    if (!settings) return;
    state.settings = { ...state.settings, ...settings };
    const theme = state.settings.theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('lang', state.settings.language || 'vi');

    const sunIcon = document.getElementById('icon-sun');
    const moonIcon = document.getElementById('icon-moon');
    if (theme === 'dark') {
      sunIcon.classList.remove('hidden');
      moonIcon.classList.add('hidden');
    } else {
      sunIcon.classList.add('hidden');
      moonIcon.classList.remove('hidden');
    }

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(key);
    });
    updateViewHeader();
  }

  function renderUser() {
    const u = state.user;
    if (!u) return;
    const displayName = u.full_name || u.username;
    document.getElementById('user-display-name').textContent = displayName;
    document.getElementById('user-email').textContent = u.email;
    const avatarEl = document.getElementById('user-avatar');
    if (u.avatar_url) {
      avatarEl.innerHTML = `<img src="${escapeHtml(u.avatar_url)}" alt="${escapeHtml(displayName)}" />`;
    } else {
      avatarEl.textContent = (displayName || 'U').slice(0, 1).toUpperCase();
    }
  }

  // ==================== DATA LOADING ====================
  async function loadAllData() {
    await Promise.all([loadStats(), loadCategories(), loadTags()]);
    await loadTasks();
    checkDueReminders();
  }

  async function loadStats() {
    try {
      const data = await API.getStats();
      state.stats = data.stats;
      renderStats();
    } catch (err) {
      console.error(err);
    }
  }

  async function loadCategories() {
    try {
      const data = await API.listCategories();
      state.categories = data.categories || [];
      renderCategories();
      populateCategorySelects();
    } catch (err) {
      console.error(err);
    }
  }

  async function loadTags() {
    try {
      const data = await API.listTags();
      state.tags = data.tags || [];
      renderTags();
    } catch (err) {
      console.error(err);
    }
  }

  async function loadTasks() {
    try {
      const params = {
        view: state.view,
        status: state.layout === 'board' ? '' : state.filters.status,
        priority: state.filters.priority,
        category_id: state.filters.category_id,
        tag_id: state.filters.tag_id,
        search: state.filters.search,
        sort: state.filters.sort,
      };
      const data = await API.listTasks(params);
      state.tasks = data.tasks || [];
      renderActiveFilters();
      renderTasks();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function refreshWorkspace() {
    await Promise.all([loadStats(), loadCategories(), loadTags(), loadTasks()]);
  }

  // ==================== RENDERING ====================
  function renderStats() {
    const s = state.stats;
    document.getElementById('count-all').textContent = s.all;
    document.getElementById('count-today').textContent = s.today;
    document.getElementById('count-upcoming').textContent = s.upcoming;
    document.getElementById('count-overdue').textContent = s.overdue;
    document.getElementById('count-archived').textContent = s.archived;
    document.getElementById('count-trash').textContent = s.trash;

    document.getElementById('stat-total').textContent = s.all;
    document.getElementById('stat-todo').textContent = s.todo;
    document.getElementById('stat-in-progress').textContent = s.in_progress;

    const pct = s.all > 0 ? Math.round((s.done / s.all) * 100) : 0;
    document.getElementById('stat-done').textContent = `${s.done} (${pct}%)`;
    document.getElementById('stat-progress-fill').style.width = `${pct}%`;
  }

  function updateViewHeader() {
    const titleEl = document.getElementById('view-title');
    const subEl = document.getElementById('view-subtitle');
    const quickAdd = document.getElementById('quick-add-form');
    const statsBar = document.getElementById('stats-bar');
    const emptyTrashBtn = document.getElementById('btn-empty-trash');

    let title = t(`nav_${state.view}`);
    if (state.filters.category_id) {
      const cat = state.categories.find((c) => String(c.id) === String(state.filters.category_id));
      if (cat) title = `${cat.name}`;
    }

    titleEl.textContent = title;

    const isSpecialView = state.view === 'trash' || state.view === 'archived';
    quickAdd.classList.toggle('hidden', isSpecialView);
    statsBar.classList.toggle('hidden', isSpecialView);
    emptyTrashBtn.classList.toggle('hidden', state.view !== 'trash');

    if (state.view === 'trash') {
      subEl.textContent = 'Các công việc đã xóa mềm — có thể khôi phục hoặc xóa vĩnh viễn.';
    } else if (state.view === 'archived') {
      subEl.textContent = 'Các công việc đã được lưu trữ gọn gàng.';
    } else {
      const now = new Date();
      subEl.textContent = now.toLocaleDateString(state.settings.language === 'en' ? 'en-US' : 'vi-VN', {
        weekday: 'long',
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      });
    }
  }

  function renderCategories() {
    const container = document.getElementById('sidebar-categories');
    if (state.categories.length === 0) {
      container.innerHTML = `<div class="muted-text" style="padding: 4px 10px;">Chưa có danh mục</div>`;
      return;
    }

    container.innerHTML = state.categories
      .map((cat) => {
        const active = String(state.filters.category_id) === String(cat.id) ? 'active' : '';
        return `
          <div class="cat-row">
            <button type="button" class="nav-item ${active}" data-cat-id="${cat.id}">
              <span class="nav-label">
                <span class="cat-dot" style="background:${escapeHtml(cat.color)}"></span>
                <span>${escapeHtml(cat.name)}</span>
              </span>
              <span class="nav-count">${cat.task_count || 0}</span>
            </button>
            <button type="button" class="icon-btn-sm cat-edit-btn" data-edit-cat="${cat.id}" title="Sửa danh mục">✎</button>
          </div>
        `;
      })
      .join('');

    container.querySelectorAll('[data-cat-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.catId;
        state.filters.category_id = state.filters.category_id === id ? '' : id;
        if (state.view === 'trash' || state.view === 'archived') {
          state.view = 'all';
          syncSidebarNavActive();
        }
        renderCategories();
        updateViewHeader();
        loadTasks();
        closeMobileSidebar();
      });
    });

    container.querySelectorAll('[data-edit-cat]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const cat = state.categories.find((c) => String(c.id) === btn.dataset.editCat);
        if (cat) openCategoryModal(cat);
      });
    });
  }

  function populateCategorySelects() {
    const options =
      `<option value="">Không danh mục</option>` +
      state.categories
        .map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`)
        .join('');

    const quickSelect = document.getElementById('quick-add-category');
    const modalSelect = document.getElementById('task-category');
    const prevQuick = quickSelect.value;
    const prevModal = modalSelect.value;
    quickSelect.innerHTML = options;
    modalSelect.innerHTML = options;
    quickSelect.value = prevQuick;
    modalSelect.value = prevModal;
  }

  function renderTags() {
    const container = document.getElementById('sidebar-tags');
    if (state.tags.length === 0) {
      container.innerHTML = `<div class="muted-text">Chưa có nhãn</div>`;
      return;
    }

    container.innerHTML = state.tags
      .map((tag) => {
        const active = String(state.filters.tag_id) === String(tag.id) ? 'active' : '';
        return `
          <span class="tag-chip ${active}" data-tag-id="${tag.id}">
            <span>#${escapeHtml(tag.name)}</span>
            <button type="button" class="tag-chip-del" data-del-tag="${tag.id}" title="Xóa nhãn">&times;</button>
          </span>
        `;
      })
      .join('');

    container.querySelectorAll('[data-tag-id]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const id = chip.dataset.tagId;
        state.filters.tag_id = state.filters.tag_id === id ? '' : id;
        if (state.view === 'trash' || state.view === 'archived') {
          state.view = 'all';
          syncSidebarNavActive();
        }
        renderTags();
        loadTasks();
        closeMobileSidebar();
      });
    });

    container.querySelectorAll('[data-del-tag]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const id = btn.dataset.delTag;
        if (!confirm('Xóa nhãn này khỏi tất cả công việc?')) return;
        try {
          await API.deleteTag(id);
          if (String(state.filters.tag_id) === String(id)) state.filters.tag_id = '';
          showToast('Đã xóa nhãn.', 'success');
          await refreshWorkspace();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });
  }

  function renderActiveFilters() {
    const el = document.getElementById('active-filters');
    const chips = [];

    if (state.filters.category_id) {
      const cat = state.categories.find((c) => String(c.id) === String(state.filters.category_id));
      if (cat) {
        chips.push({ label: `Danh mục: ${cat.name}`, clear: () => { state.filters.category_id = ''; renderCategories(); } });
      }
    }
    if (state.filters.tag_id) {
      const tag = state.tags.find((tg) => String(tg.id) === String(state.filters.tag_id));
      if (tag) {
        chips.push({ label: `Nhãn: #${tag.name}`, clear: () => { state.filters.tag_id = ''; renderTags(); } });
      }
    }
    if (state.filters.search) {
      chips.push({
        label: `Tìm kiếm: "${state.filters.search}"`,
        clear: () => {
          state.filters.search = '';
          document.getElementById('search-input').value = '';
        },
      });
    }

    if (chips.length === 0) {
      el.classList.add('hidden');
      el.innerHTML = '';
      return;
    }

    el.classList.remove('hidden');
    el.innerHTML = '';
    chips.forEach((chip) => {
      const span = document.createElement('span');
      span.className = 'filter-chip';
      span.innerHTML = `${escapeHtml(chip.label)} <button type="button">&times;</button>`;
      span.querySelector('button').addEventListener('click', () => {
        chip.clear();
        updateViewHeader();
        loadTasks();
      });
      el.appendChild(span);
    });
  }

  function buildTaskCardHtml(task, isBoard = false) {
    const overdue = isOverdue(task);
    const today = isToday(task.due_date);
    const doneSubtasks = (task.subtasks || []).filter((s) => s.is_done).length;
    const totalSubtasks = (task.subtasks || []).length;
    const pendingReminders = (task.reminders || []).filter((r) => !r.is_sent).length;
    const isTrash = state.view === 'trash';

    const checkSymbol = task.status === 'done' ? '✓' : task.status === 'in_progress' ? '•' : '';
    const draggableAttr = !isTrash && (isBoard || state.filters.sort === 'position') ? 'draggable="true"' : '';

    const metaBadges = [];
    if (task.category_name) {
      metaBadges.push(
        `<span class="badge"><span class="cat-dot" style="background:${escapeHtml(task.category_color || '#3498db')}"></span>${escapeHtml(task.category_name)}</span>`
      );
    }
    metaBadges.push(
      `<span class="badge badge-priority-${task.priority}">${escapeHtml(t(`priority_${task.priority}`))}</span>`
    );
    if (!isBoard) {
      metaBadges.push(
        `<span class="badge badge-status-${task.status}">${escapeHtml(t(`status_${task.status}`))}</span>`
      );
    }
    if (task.due_date) {
      const cls = overdue ? 'badge-overdue' : today ? 'badge-today' : '';
      const prefix = overdue ? '⚠ Quá hạn: ' : '📅 ';
      metaBadges.push(`<span class="badge ${cls}">${prefix}${escapeHtml(formatDisplayDate(task.due_date))}</span>`);
    }
    if (totalSubtasks > 0) {
      metaBadges.push(`<span class="badge">☑ ${doneSubtasks}/${totalSubtasks}</span>`);
    }
    if (pendingReminders > 0) {
      metaBadges.push(`<span class="badge">🔔 ${pendingReminders}</span>`);
    }
    (task.tags || []).forEach((tg) => {
      metaBadges.push(`<span class="badge badge-tag">#${escapeHtml(tg.name)}</span>`);
    });

    if (isBoard) {
      return `
        <article class="task-card ${task.status === 'done' ? 'is-done' : ''}" data-task-id="${task.id}" ${draggableAttr}>
          <div class="kanban-card-top">
            <button type="button" class="task-check-btn status-${task.status}" data-toggle-done="${task.id}" title="Đánh dấu hoàn thành">${checkSymbol}</button>
            <div class="task-body" data-open-task="${task.id}">
              <div class="task-title">${escapeHtml(task.title)}</div>
              ${task.description ? `<p class="task-desc">${escapeHtml(task.description)}</p>` : ''}
            </div>
          </div>
          <div class="task-meta">${metaBadges.join('')}</div>
          <div class="kanban-card-footer">
            <span class="muted-text">#${task.id}</span>
            <div class="task-actions">
              <button type="button" class="icon-btn-sm" data-open-task="${task.id}" title="Chi tiết / Sửa">✎</button>
              <button type="button" class="icon-btn-sm" data-delete-task="${task.id}" title="Xóa">🗑</button>
            </div>
          </div>
        </article>
      `;
    }

    const actionsHtml = isTrash
      ? `
          <button type="button" class="btn btn-secondary btn-sm" data-restore-task="${task.id}">Khôi phục</button>
          <button type="button" class="btn btn-danger-ghost btn-sm" data-perm-delete-task="${task.id}">Xóa vĩnh viễn</button>
        `
      : `
          <select class="status-select-inline" data-status-select="${task.id}" aria-label="Trạng thái">
            <option value="todo" ${task.status === 'todo' ? 'selected' : ''}>${t('status_todo')}</option>
            <option value="in_progress" ${task.status === 'in_progress' ? 'selected' : ''}>${t('status_in_progress')}</option>
            <option value="done" ${task.status === 'done' ? 'selected' : ''}>${t('status_done')}</option>
          </select>
          <button type="button" class="icon-btn-sm" data-open-task="${task.id}" title="Sửa & chi tiết">✎</button>
          <button type="button" class="icon-btn-sm" data-archive-task="${task.id}" title="${task.is_archived ? 'Bỏ lưu trữ' : 'Lưu trữ'}">${task.is_archived ? '📤' : '📦'}</button>
          <button type="button" class="icon-btn-sm" data-delete-task="${task.id}" title="Chuyển vào thùng rác">🗑</button>
        `;

    return `
      <article class="task-card ${task.status === 'done' ? 'is-done' : ''}" data-task-id="${task.id}" ${draggableAttr}>
        ${!isTrash && state.filters.sort === 'position' ? '<span class="drag-handle" title="Kéo để sắp xếp">⋮⋮</span>' : ''}
        ${!isTrash ? `<button type="button" class="task-check-btn status-${task.status}" data-toggle-done="${task.id}" title="Đổi trạng thái hoàn thành">${checkSymbol}</button>` : ''}
        <div class="task-body" data-open-task="${task.id}">
          <div class="task-title-row">
            <span class="task-title">${escapeHtml(task.title)}</span>
          </div>
          ${task.description ? `<p class="task-desc">${escapeHtml(task.description)}</p>` : ''}
          <div class="task-meta">${metaBadges.join('')}</div>
        </div>
        <div class="task-actions">${actionsHtml}</div>
      </article>
    `;
  }

  function renderTasks() {
    const container = document.getElementById('tasks-container');

    if (state.tasks.length === 0 && state.layout === 'list') {
      const desc =
        state.view === 'trash'
          ? t('empty_trash_desc')
          : state.view === 'archived'
          ? t('empty_archived_desc')
          : t('empty_desc');
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">${state.view === 'trash' ? '🗑️' : state.view === 'archived' ? '📦' : '✨'}</div>
          <h3>${escapeHtml(t('empty_title'))}</h3>
          <p>${escapeHtml(desc)}</p>
          ${state.view !== 'trash' && state.view !== 'archived' ? `<button type="button" class="btn btn-primary" id="btn-empty-add">+ ${escapeHtml(t('btn_new_task'))}</button>` : ''}
        </div>
      `;
      const emptyBtn = document.getElementById('btn-empty-add');
      if (emptyBtn) emptyBtn.addEventListener('click', () => openTaskModal(null));
      return;
    }

    if (state.layout === 'board' && state.view !== 'trash') {
      const cols = [
        { key: 'todo', title: `📝 ${t('status_todo')}` },
        { key: 'in_progress', title: `⚡ ${t('status_in_progress')}` },
        { key: 'done', title: `✅ ${t('status_done')}` },
      ];

      container.innerHTML = `
        <div class="kanban-board">
          ${cols
            .map((col) => {
              const items = state.tasks.filter((tk) => tk.status === col.key);
              return `
                <div class="kanban-col" data-kanban-status="${col.key}">
                  <div class="kanban-col-header">
                    <span>${col.title}</span>
                    <span class="nav-count">${items.length}</span>
                  </div>
                  <div class="kanban-col-cards">
                    ${
                      items.length > 0
                        ? items.map((tk) => buildTaskCardHtml(tk, true)).join('')
                        : `<div class="muted-text" style="text-align:center; padding: 24px 8px;">Kéo công việc vào đây</div>`
                    }
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      `;
      bindTaskCardEvents(container, true);
      return;
    }

    container.innerHTML = `<div class="task-list">${state.tasks.map((tk) => buildTaskCardHtml(tk, false)).join('')}</div>`;
    bindTaskCardEvents(container, false);
  }

  function bindTaskCardEvents(container, isBoard) {
    container.querySelectorAll('[data-toggle-done]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const id = Number(btn.dataset.toggleDone);
        const task = state.tasks.find((tk) => tk.id === id);
        if (!task) return;
        const nextStatus = task.status === 'done' ? 'todo' : 'done';
        try {
          await API.updateTaskStatus(id, nextStatus);
          await refreshWorkspace();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    container.querySelectorAll('[data-status-select]').forEach((sel) => {
      sel.addEventListener('change', async (e) => {
        e.stopPropagation();
        const id = Number(sel.dataset.statusSelect);
        try {
          await API.updateTaskStatus(id, sel.value);
          await refreshWorkspace();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    container.querySelectorAll('[data-open-task]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (state.view === 'trash') return;
        e.stopPropagation();
        const id = Number(el.dataset.openTask);
        const task = state.tasks.find((tk) => tk.id === id);
        if (task) openTaskModal(task);
      });
    });

    container.querySelectorAll('[data-archive-task]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const id = Number(btn.dataset.archiveTask);
        const task = state.tasks.find((tk) => tk.id === id);
        if (!task) return;
        try {
          await API.archiveTask(id, !task.is_archived);
          showToast(task.is_archived ? 'Đã bỏ lưu trữ công việc.' : 'Đã lưu trữ công việc.', 'success');
          await refreshWorkspace();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    container.querySelectorAll('[data-delete-task]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const id = Number(btn.dataset.deleteTask);
        try {
          await API.deleteTask(id, false);
          showToast('Đã chuyển công việc vào thùng rác.', 'info');
          await refreshWorkspace();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    container.querySelectorAll('[data-restore-task]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const id = Number(btn.dataset.restoreTask);
        try {
          await API.restoreTask(id);
          showToast('Đã khôi phục công việc.', 'success');
          await refreshWorkspace();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    container.querySelectorAll('[data-perm-delete-task]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const id = Number(btn.dataset.permDeleteTask);
        if (!confirm('Xóa vĩnh viễn công việc này? Hành động không thể hoàn tác.')) return;
        try {
          await API.deleteTask(id, true);
          showToast('Đã xóa vĩnh viễn.', 'success');
          await refreshWorkspace();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    // Drag & Drop
    container.querySelectorAll('.task-card[draggable="true"]').forEach((card) => {
      card.addEventListener('dragstart', (e) => {
        state.dragTaskId = Number(card.dataset.taskId);
        card.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(state.dragTaskId));
      });

      card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
        container.querySelectorAll('.drag-over').forEach((el) => el.classList.remove('drag-over'));
        state.dragTaskId = null;
      });

      if (!isBoard) {
        card.addEventListener('dragover', (e) => {
          e.preventDefault();
          if (Number(card.dataset.taskId) !== state.dragTaskId) {
            card.classList.add('drag-over');
          }
        });
        card.addEventListener('dragleave', () => card.classList.remove('drag-over'));
        card.addEventListener('drop', async (e) => {
          e.preventDefault();
          card.classList.remove('drag-over');
          const targetId = Number(card.dataset.taskId);
          const sourceId = state.dragTaskId;
          if (!sourceId || sourceId === targetId) return;

          const ids = state.tasks.map((tk) => tk.id);
          const fromIdx = ids.indexOf(sourceId);
          const toIdx = ids.indexOf(targetId);
          if (fromIdx === -1 || toIdx === -1) return;

          ids.splice(fromIdx, 1);
          ids.splice(toIdx, 0, sourceId);

          try {
            await API.reorderTasks(ids);
            await loadTasks();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      }
    });

    if (isBoard) {
      container.querySelectorAll('.kanban-col').forEach((col) => {
        col.addEventListener('dragover', (e) => {
          e.preventDefault();
          col.classList.add('drag-over');
        });
        col.addEventListener('dragleave', () => col.classList.remove('drag-over'));
        col.addEventListener('drop', async (e) => {
          e.preventDefault();
          col.classList.remove('drag-over');
          const newStatus = col.dataset.kanbanStatus;
          const taskId = state.dragTaskId;
          if (!taskId || !newStatus) return;
          const task = state.tasks.find((tk) => tk.id === taskId);
          if (!task || task.status === newStatus) return;

          try {
            await API.updateTaskStatus(taskId, newStatus);
            await refreshWorkspace();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      });
    }
  }

  // ==================== TASK MODAL ====================
  function renderModalTagsPicker() {
    const picker = document.getElementById('task-tags-picker');
    if (state.tags.length === 0) {
      picker.innerHTML = `<span class="muted-text">Chưa có nhãn nào. Hãy tạo nhãn ở thanh bên trái.</span>`;
      return;
    }
    picker.innerHTML = state.tags
      .map((tg) => {
        const selected = state.selectedModalTagIds.has(tg.id) ? 'selected' : '';
        return `<button type="button" class="tag-pick-btn ${selected}" data-pick-tag="${tg.id}">#${escapeHtml(tg.name)}</button>`;
      })
      .join('');

    picker.querySelectorAll('[data-pick-tag]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.pickTag);
        if (state.selectedModalTagIds.has(id)) {
          state.selectedModalTagIds.delete(id);
          btn.classList.remove('selected');
        } else {
          state.selectedModalTagIds.add(id);
          btn.classList.add('selected');
        }
      });
    });
  }

  function renderModalSubtasks(task) {
    const list = document.getElementById('subtasks-list');
    const label = document.getElementById('subtask-progress-label');
    const subtasks = task.subtasks || [];
    const doneCount = subtasks.filter((s) => s.is_done).length;
    label.textContent = `${doneCount}/${subtasks.length} hoàn thành`;

    if (subtasks.length === 0) {
      list.innerHTML = `<div class="muted-text">Chưa có công việc con nào.</div>`;
      return;
    }

    list.innerHTML = subtasks
      .map(
        (st) => `
        <div class="subtask-item ${st.is_done ? 'done' : ''}">
          <label class="subtask-left">
            <input type="checkbox" data-toggle-subtask="${st.id}" ${st.is_done ? 'checked' : ''} />
            <span>${escapeHtml(st.title)}</span>
          </label>
          <button type="button" class="icon-btn-sm" data-del-subtask="${st.id}" title="Xóa">&times;</button>
        </div>
      `
      )
      .join('');

    list.querySelectorAll('[data-toggle-subtask]').forEach((cb) => {
      cb.addEventListener('change', async () => {
        const subtaskId = Number(cb.dataset.toggleSubtask);
        try {
          await API.updateSubtask(task.id, subtaskId, { is_done: cb.checked });
          await reloadEditingTask(task.id);
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    list.querySelectorAll('[data-del-subtask]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const subtaskId = Number(btn.dataset.delSubtask);
        try {
          await API.deleteSubtask(task.id, subtaskId);
          await reloadEditingTask(task.id);
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });
  }

  function renderModalReminders(task) {
    const list = document.getElementById('task-reminders-list');
    const reminders = task.reminders || [];
    if (reminders.length === 0) {
      list.innerHTML = `<div class="muted-text">Chưa đặt lịch nhắc cho công việc này.</div>`;
      return;
    }

    list.innerHTML = reminders
      .map(
        (r) => `
        <div class="reminder-item">
          <div>
            <strong>${escapeHtml(formatDisplayDate(r.remind_at))}</strong>
            <span class="badge" style="margin-left:6px;">${r.channel === 'email' ? 'Email' : 'Web'}</span>
            <span class="badge ${r.is_sent ? 'badge-status-done' : 'badge-today'}" style="margin-left:4px;">
              ${r.is_sent ? 'Đã nhắc' : 'Đang chờ'}
            </span>
          </div>
          <button type="button" class="icon-btn-sm" data-del-reminder="${r.id}" title="Xóa lịch nhắc">&times;</button>
        </div>
      `
      )
      .join('');

    list.querySelectorAll('[data-del-reminder]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const reminderId = Number(btn.dataset.delReminder);
        try {
          await API.deleteReminder(reminderId);
          await reloadEditingTask(task.id);
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });
  }

  async function reloadEditingTask(taskId) {
    const { task } = await API.getTask(taskId);
    state.editingTask = task;
    renderModalSubtasks(task);
    renderModalReminders(task);
    await loadTasks();
  }

  function openTaskModal(task) {
    state.editingTask = task || null;
    const isEdit = Boolean(task);

    document.getElementById('task-modal-title').textContent = isEdit
      ? `Chỉnh sửa công việc #${task.id}`
      : 'Thêm công việc mới';
    document.getElementById('task-id').value = isEdit ? task.id : '';
    document.getElementById('task-title').value = isEdit ? task.title : '';
    document.getElementById('task-description').value = isEdit ? task.description || '' : '';
    document.getElementById('task-status').value = isEdit ? task.status : 'todo';
    document.getElementById('task-priority').value = isEdit ? task.priority : 'medium';
    document.getElementById('task-category').value = isEdit
      ? task.category_id || ''
      : state.filters.category_id || '';
    document.getElementById('task-start-date').value = isEdit ? toDatetimeLocalValue(task.start_date) : '';
    document.getElementById('task-due-date').value = isEdit ? toDatetimeLocalValue(task.due_date) : '';
    document.getElementById('task-initial-remind').value = '';
    document.getElementById('task-initial-channel').value = 'web';

    state.selectedModalTagIds = new Set(isEdit ? (task.tags || []).map((tg) => tg.id) : []);
    renderModalTagsPicker();

    document.getElementById('new-task-reminder-row').classList.toggle('hidden', isEdit);
    document.getElementById('task-extras').classList.toggle('hidden', !isEdit);

    const archiveBtn = document.getElementById('btn-modal-archive');
    const deleteBtn = document.getElementById('btn-modal-delete');
    archiveBtn.classList.toggle('hidden', !isEdit);
    deleteBtn.classList.toggle('hidden', !isEdit);

    if (isEdit) {
      archiveBtn.textContent = task.is_archived ? 'Bỏ lưu trữ' : 'Lưu trữ';
      renderModalSubtasks(task);
      renderModalReminders(task);
    }

    openModal('task-modal');
    setTimeout(() => document.getElementById('task-title').focus(), 50);
  }

  // ==================== CATEGORY MODAL ====================
  function openCategoryModal(category = null) {
    const isEdit = Boolean(category);
    document.getElementById('category-modal-title').textContent = isEdit ? 'Sửa danh mục' : 'Thêm danh mục';
    document.getElementById('category-id').value = isEdit ? category.id : '';
    document.getElementById('category-name').value = isEdit ? category.name : '';
    document.getElementById('category-color').value = isEdit ? category.color : '#3b82f6';
    document.getElementById('btn-delete-category').classList.toggle('hidden', !isEdit);
    openModal('category-modal');
    setTimeout(() => document.getElementById('category-name').focus(), 50);
  }

  // ==================== REMINDERS ====================
  async function checkDueReminders() {
    if (!API.getToken()) return;
    try {
      const { reminders } = await API.listDueReminders();
      const badge = document.getElementById('reminder-badge');
      badge.classList.toggle('hidden', !reminders || reminders.length === 0);

      for (const r of reminders || []) {
        if (state.shownReminderIds.has(r.id)) continue;
        state.shownReminderIds.add(r.id);

        const toast = showToast(`🔔 Nhắc việc: "${r.task_title}" (${formatDisplayDate(r.remind_at)})`, 'reminder', 0);
        const okBtn = document.createElement('button');
        okBtn.type = 'button';
        okBtn.className = 'btn btn-secondary btn-sm';
        okBtn.style.marginTop = '8px';
        okBtn.textContent = 'Đã xem';
        okBtn.addEventListener('click', async () => {
          try {
            await API.markReminderSent(r.id);
            toast.remove();
            checkDueReminders();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
        toast.firstElementChild.appendChild(document.createElement('br'));
        toast.firstElementChild.appendChild(okBtn);
      }
    } catch (err) {
      console.error('Reminder poll error:', err);
    }
  }

  async function openRemindersModal() {
    const list = document.getElementById('all-reminders-list');
    list.innerHTML = `<div class="muted-text">Đang tải...</div>`;
    openModal('reminders-modal');
    try {
      const { reminders } = await API.listReminders();
      if (!reminders || reminders.length === 0) {
        list.innerHTML = `<div class="muted-text">Bạn chưa có lịch nhắc việc nào. Hãy mở một công việc để đặt lịch nhắc!</div>`;
        return;
      }

      list.innerHTML = reminders
        .map(
          (r) => `
          <div class="reminder-item">
            <div>
              <div><strong>${escapeHtml(r.task_title)}</strong></div>
              <div class="muted-text" style="margin-top:2px;">
                ⏰ ${escapeHtml(formatDisplayDate(r.remind_at))} · ${r.channel === 'email' ? 'Email' : 'Web'} ·
                <strong>${r.is_sent ? 'Đã nhắc' : 'Đang chờ'}</strong>
              </div>
            </div>
            <div style="display:flex; gap:6px;">
              ${!r.is_sent ? `<button type="button" class="btn btn-secondary btn-sm" data-mark-sent="${r.id}">Đã xem</button>` : ''}
              <button type="button" class="icon-btn-sm" data-del-all-rem="${r.id}" title="Xóa">&times;</button>
            </div>
          </div>
        `
        )
        .join('');

      list.querySelectorAll('[data-mark-sent]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await API.markReminderSent(btn.dataset.markSent);
          openRemindersModal();
          checkDueReminders();
        });
      });

      list.querySelectorAll('[data-del-all-rem]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await API.deleteReminder(btn.dataset.delAllRem);
          openRemindersModal();
          loadTasks();
        });
      });
    } catch (err) {
      list.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message)}</div>`;
    }
  }

  // ==================== SETTINGS MODAL ====================
  function openSettingsModal() {
    document.getElementById('setting-theme').value = state.settings.theme || 'light';
    document.getElementById('setting-language').value = state.settings.language || 'vi';
    document.getElementById('setting-timezone').value = state.settings.timezone || 'Asia/Ho_Chi_Minh';

    if (state.user) {
      document.getElementById('profile-username').value = state.user.username || '';
      document.getElementById('profile-email').value = state.user.email || '';
      document.getElementById('profile-fullname').value = state.user.full_name || '';
      document.getElementById('profile-avatar-url').value = state.user.avatar_url || '';
      document.getElementById('profile-last-login').textContent = state.user.last_login_at
        ? `Lần đăng nhập gần nhất: ${formatDisplayDate(state.user.last_login_at)}`
        : '';
    }
    document.getElementById('password-form').reset();
    openModal('settings-modal');
  }

  // ==================== NAVIGATION & UI HELPERS ====================
  function syncSidebarNavActive() {
    document.querySelectorAll('.sidebar-nav .nav-item[data-view]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === state.view);
    });
  }

  function closeMobileSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebar-overlay').classList.add('hidden');
  }

  function logout() {
    if (state.reminderTimer) {
      clearInterval(state.reminderTimer);
      state.reminderTimer = null;
    }
    API.setToken(null);
    state.user = null;
    state.tasks = [];
    state.categories = [];
    state.tags = [];
    state.shownReminderIds.clear();
    AuthUI.showAuth();
  }

  // ==================== EVENT BINDINGS ====================
  function bindEvents() {
    // Modal close buttons / backdrops
    document.querySelectorAll('[data-close-modal]').forEach((el) => {
      el.addEventListener('click', () => closeModal(el.dataset.closeModal));
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal:not(.hidden)').forEach((m) => m.classList.add('hidden'));
      }
    });

    // Mobile sidebar toggle
    document.getElementById('btn-menu-toggle').addEventListener('click', () => {
      document.getElementById('sidebar').classList.add('open');
      document.getElementById('sidebar-overlay').classList.remove('hidden');
    });
    document.getElementById('sidebar-overlay').addEventListener('click', closeMobileSidebar);

    // Sidebar primary views
    document.querySelectorAll('.sidebar-nav .nav-item[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.view = btn.dataset.view;
        state.filters.category_id = '';
        state.filters.tag_id = '';
        syncSidebarNavActive();
        renderCategories();
        renderTags();
        updateViewHeader();
        loadTasks();
        closeMobileSidebar();
      });
    });

    // Layout toggle (List vs Kanban Board)
    document.querySelectorAll('.layout-btn[data-layout]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.layout = btn.dataset.layout;
        document.querySelectorAll('.layout-btn[data-layout]').forEach((b) =>
          b.classList.toggle('active', b.dataset.layout === state.layout)
        );
        document.getElementById('status-filter-pills').classList.toggle('hidden', state.layout === 'board');
        loadTasks();
      });
    });

    // Status filter pills
    document.querySelectorAll('#status-filter-pills .pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.filters.status = btn.dataset.status;
        document.querySelectorAll('#status-filter-pills .pill').forEach((b) =>
          b.classList.toggle('active', b.dataset.status === state.filters.status)
        );
        loadTasks();
      });
    });

    // Priority filter & sort
    document.getElementById('filter-priority').addEventListener('change', (e) => {
      state.filters.priority = e.target.value;
      loadTasks();
    });
    document.getElementById('sort-select').addEventListener('change', (e) => {
      state.filters.sort = e.target.value;
      loadTasks();
    });

    // Debounced search
    let searchTimer = null;
    document.getElementById('search-input').addEventListener('input', (e) => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.filters.search = e.target.value.trim();
        loadTasks();
      }, 260);
    });

    // Quick add task
    document.getElementById('quick-add-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const titleInput = document.getElementById('quick-add-title');
      const title = titleInput.value.trim();
      if (!title) return;

      const payload = {
        title,
        category_id: document.getElementById('quick-add-category').value || state.filters.category_id || null,
        priority: document.getElementById('quick-add-priority').value || 'medium',
        due_date: document.getElementById('quick-add-due').value || null,
        tag_ids: state.filters.tag_id ? [Number(state.filters.tag_id)] : [],
      };

      try {
        await API.createTask(payload);
        titleInput.value = '';
        document.getElementById('quick-add-due').value = '';
        showToast('Đã thêm công việc mới.', 'success');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // New task modal trigger
    document.getElementById('btn-new-task').addEventListener('click', () => openTaskModal(null));

    // Save task form
    document.getElementById('task-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('task-id').value;
      const payload = {
        title: document.getElementById('task-title').value.trim(),
        description: document.getElementById('task-description').value.trim(),
        status: document.getElementById('task-status').value,
        priority: document.getElementById('task-priority').value,
        category_id: document.getElementById('task-category').value || null,
        start_date: document.getElementById('task-start-date').value || null,
        due_date: document.getElementById('task-due-date').value || null,
        tag_ids: Array.from(state.selectedModalTagIds),
      };

      if (!id) {
        const remindAt = document.getElementById('task-initial-remind').value;
        if (remindAt) {
          payload.remind_at = remindAt;
          payload.reminder_channel = document.getElementById('task-initial-channel').value;
        }
      }

      try {
        if (id) {
          await API.updateTask(id, payload);
          showToast('Đã cập nhật công việc.', 'success');
        } else {
          await API.createTask(payload);
          showToast('Đã tạo công việc mới.', 'success');
        }
        closeModal('task-modal');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // Modal archive & delete
    document.getElementById('btn-modal-archive').addEventListener('click', async () => {
      if (!state.editingTask) return;
      try {
        await API.archiveTask(state.editingTask.id, !state.editingTask.is_archived);
        showToast(state.editingTask.is_archived ? 'Đã bỏ lưu trữ.' : 'Đã lưu trữ công việc.', 'success');
        closeModal('task-modal');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('btn-modal-delete').addEventListener('click', async () => {
      if (!state.editingTask) return;
      try {
        await API.deleteTask(state.editingTask.id, false);
        showToast('Đã chuyển công việc vào thùng rác.', 'info');
        closeModal('task-modal');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // Add subtask inside modal
    async function handleAddSubtask() {
      if (!state.editingTask) return;
      const input = document.getElementById('new-subtask-input');
      const title = input.value.trim();
      if (!title) return;
      try {
        await API.createSubtask(state.editingTask.id, title);
        input.value = '';
        await reloadEditingTask(state.editingTask.id);
      } catch (err) {
        showToast(err.message, 'error');
      }
    }
    document.getElementById('btn-add-subtask').addEventListener('click', handleAddSubtask);
    document.getElementById('new-subtask-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleAddSubtask();
      }
    });

    // Add reminder inside modal
    document.getElementById('btn-add-reminder').addEventListener('click', async () => {
      if (!state.editingTask) return;
      const remindAt = document.getElementById('new-reminder-time').value;
      const channel = document.getElementById('new-reminder-channel').value;
      if (!remindAt) {
        showToast('Vui lòng chọn thời điểm nhắc.', 'error');
        return;
      }
      try {
        await API.createReminder(state.editingTask.id, { remind_at: remindAt, channel });
        document.getElementById('new-reminder-time').value = '';
        showToast('Đã đặt lịch nhắc việc.', 'success');
        await reloadEditingTask(state.editingTask.id);
        checkDueReminders();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // Empty trash
    document.getElementById('btn-empty-trash').addEventListener('click', async () => {
      if (!confirm('Xóa vĩnh viễn toàn bộ công việc trong thùng rác?')) return;
      try {
        await API.emptyTrash();
        showToast('Đã dọn sạch thùng rác.', 'success');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // Category modal
    document.getElementById('btn-add-category').addEventListener('click', () => openCategoryModal(null));
    document.querySelectorAll('#color-swatches .swatch').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.getElementById('category-color').value = btn.dataset.color;
      });
    });

    document.getElementById('category-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('category-id').value;
      const name = document.getElementById('category-name').value.trim();
      const color = document.getElementById('category-color').value;
      try {
        if (id) {
          await API.updateCategory(id, { name, color });
          showToast('Đã cập nhật danh mục.', 'success');
        } else {
          await API.createCategory({ name, color });
          showToast('Đã tạo danh mục mới.', 'success');
        }
        closeModal('category-modal');
        await refreshWorkspace();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('btn-delete-category').addEventListener('click', async () => {
      const id = document.getElementById('category-id').value;
      if (!id || !confirm('Xóa danh mục này? Công việc thuộc danh mục vẫn được giữ lại.')) return;
      try {
        await API.deleteCategory(id);
        if (String(state.filters.category_id) === String(id)) state.filters.category_id = '';
        closeModal('category-modal');
        showToast('Đã xóa danh mục.', 'success');
        await refreshWorkspace();
        updateViewHeader();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // Tag modal
    document.getElementById('btn-add-tag').addEventListener('click', () => {
      document.getElementById('tag-form').reset();
      openModal('tag-modal');
      setTimeout(() => document.getElementById('tag-name').focus(), 50);
    });

    document.getElementById('tag-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('tag-name').value.trim();
      if (!name) return;
      try {
        await API.createTag({ name });
        closeModal('tag-modal');
        showToast('Đã tạo nhãn mới.', 'success');
        await loadTags();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // Theme quick toggle
    document.getElementById('btn-theme-toggle').addEventListener('click', async () => {
      const nextTheme = state.settings.theme === 'dark' ? 'light' : 'dark';
      applySettings({ theme: nextTheme });
      try {
        await API.updateSettings({ theme: nextTheme });
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // Reminders button
    document.getElementById('btn-reminders').addEventListener('click', openRemindersModal);

    // Settings & Profile modal
    document.getElementById('btn-open-settings').addEventListener('click', openSettingsModal);

    document.querySelectorAll('[data-settings-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        const target = tab.dataset.settingsTab;
        document.querySelectorAll('[data-settings-tab]').forEach((b) =>
          b.classList.toggle('active', b.dataset.settingsTab === target)
        );
        document.getElementById('settings-form').classList.toggle('hidden', target !== 'preferences');
        document.getElementById('profile-form').classList.toggle('hidden', target !== 'profile');
        document.getElementById('password-form').classList.toggle('hidden', target !== 'password');
      });
    });

    document.getElementById('settings-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        theme: document.getElementById('setting-theme').value,
        language: document.getElementById('setting-language').value,
        timezone: document.getElementById('setting-timezone').value,
      };
      try {
        const data = await API.updateSettings(payload);
        applySettings(data.settings);
        showToast('Đã lưu cài đặt.', 'success');
        closeModal('settings-modal');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('profile-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        full_name: document.getElementById('profile-fullname').value.trim(),
        avatar_url: document.getElementById('profile-avatar-url').value.trim(),
      };
      try {
        const data = await API.updateProfile(payload);
        state.user = data.user;
        renderUser();
        showToast('Đã cập nhật hồ sơ cá nhân.', 'success');
        closeModal('settings-modal');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('password-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const current_password = document.getElementById('current-password').value;
      const new_password = document.getElementById('new-password').value;
      const confirm_password = document.getElementById('confirm-password').value;
      if (new_password !== confirm_password) {
        showToast('Mật khẩu nhập lại không khớp.', 'error');
        return;
      }
      try {
        await API.changePassword({ current_password, new_password });
        document.getElementById('password-form').reset();
        showToast('Đổi mật khẩu thành công.', 'success');
        closeModal('settings-modal');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // Logout & expired token listener
    document.getElementById('btn-logout').addEventListener('click', logout);
    window.addEventListener('auth:expired', () => {
      showToast('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.', 'error');
      logout();
    });
  }

  // ==================== BOOTSTRAP ====================
  async function startApp(user, settings) {
    state.user = user;
    renderUser();
    applySettings(settings);
    updateViewHeader();
    await loadAllData();
    if (state.reminderTimer) clearInterval(state.reminderTimer);
    state.reminderTimer = setInterval(checkDueReminders, 30000);
  }

  async function init() {
    bindEvents();
    AuthUI.init((user, settings) => startApp(user, settings));

    if (!API.getToken()) {
      AuthUI.showAuth();
      return;
    }

    try {
      const data = await API.getProfile();
      AuthUI.showApp();
      await startApp(data.user, data.settings);
    } catch (err) {
      API.setToken(null);
      AuthUI.showAuth();
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
