/* API Client for ToDo List Web App */
window.API = (() => {
  const TOKEN_KEY = 'todo_app_token';
  const BASE = '/api';

  function getToken() {
    return localStorage.getItem(TOKEN_KEY);
  }

  function setToken(token) {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  }

  async function request(path, options = {}) {
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    };
    const token = getToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(`${BASE}${path}`, {
      ...options,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401 && !path.startsWith('/auth/login') && !path.startsWith('/auth/register')) {
        setToken(null);
        window.dispatchEvent(new CustomEvent('auth:expired'));
      }
      const err = new Error(data.message || `Lỗi máy chủ (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  function toQuery(params = {}) {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        qs.set(k, String(v));
      }
    });
    const str = qs.toString();
    return str ? `?${str}` : '';
  }

  return {
    getToken,
    setToken,

    // Auth
    register: (body) => request('/auth/register', { method: 'POST', body }),
    login: (body) => request('/auth/login', { method: 'POST', body }),
    getProfile: () => request('/auth/me'),
    updateProfile: (body) => request('/auth/profile', { method: 'PUT', body }),
    changePassword: (body) => request('/auth/password', { method: 'PUT', body }),

    // Tasks
    getStats: () => request('/tasks/stats'),
    listTasks: (params) => request(`/tasks${toQuery(params)}`),
    getTask: (id) => request(`/tasks/${id}`),
    createTask: (body) => request('/tasks', { method: 'POST', body }),
    updateTask: (id, body) => request(`/tasks/${id}`, { method: 'PUT', body }),
    updateTaskStatus: (id, status) =>
      request(`/tasks/${id}/status`, { method: 'PATCH', body: { status } }),
    archiveTask: (id, is_archived) =>
      request(`/tasks/${id}/archive`, { method: 'PATCH', body: { is_archived } }),
    reorderTasks: (orderedIds) =>
      request('/tasks/reorder', { method: 'PATCH', body: { orderedIds } }),
    deleteTask: (id, permanent = false) =>
      request(`/tasks/${id}${permanent ? '?permanent=true' : ''}`, { method: 'DELETE' }),
    restoreTask: (id) => request(`/tasks/${id}/restore`, { method: 'PATCH' }),
    emptyTrash: () => request('/tasks/trash/empty', { method: 'DELETE' }),

    // Subtasks
    createSubtask: (taskId, title) =>
      request(`/tasks/${taskId}/subtasks`, { method: 'POST', body: { title } }),
    updateSubtask: (taskId, subtaskId, body) =>
      request(`/tasks/${taskId}/subtasks/${subtaskId}`, { method: 'PUT', body }),
    deleteSubtask: (taskId, subtaskId) =>
      request(`/tasks/${taskId}/subtasks/${subtaskId}`, { method: 'DELETE' }),

    // Categories
    listCategories: () => request('/categories'),
    createCategory: (body) => request('/categories', { method: 'POST', body }),
    updateCategory: (id, body) => request(`/categories/${id}`, { method: 'PUT', body }),
    deleteCategory: (id) => request(`/categories/${id}`, { method: 'DELETE' }),

    // Tags
    listTags: () => request('/tags'),
    createTag: (body) => request('/tags', { method: 'POST', body }),
    updateTag: (id, body) => request(`/tags/${id}`, { method: 'PUT', body }),
    deleteTag: (id) => request(`/tags/${id}`, { method: 'DELETE' }),

    // Reminders
    listReminders: () => request('/reminders'),
    listDueReminders: () => request('/reminders/due'),
    createReminder: (taskId, body) =>
      request(`/tasks/${taskId}/reminders`, { method: 'POST', body }),
    markReminderSent: (id) => request(`/reminders/${id}/sent`, { method: 'PATCH' }),
    deleteReminder: (id) => request(`/reminders/${id}`, { method: 'DELETE' }),

    // Settings
    getSettings: () => request('/settings'),
    updateSettings: (body) => request('/settings', { method: 'PUT', body }),
  };
})();
