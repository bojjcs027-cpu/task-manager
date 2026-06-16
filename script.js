/**
 * script.js — Dashboard Frontend
 *
 * Handles:
 *  - Auth guard + logout
 *  - Fetching, displaying, creating, updating, deleting tasks
 *  - Real-time updates via Socket.io
 *  - Search and filter
 *  - Toast notifications
 *  - Stats counters
 */

'use strict';

/* ── 1. Auth Guard ───────────────────────────────────────────── */
const token = localStorage.getItem('token');
const user  = JSON.parse(localStorage.getItem('user') || 'null');

// If not authenticated, redirect to login
if (!token || !user) window.location.href = 'login.html';

// Populate topbar user info
document.getElementById('userName').textContent   = user?.username || '';
document.getElementById('userAvatar').textContent = (user?.username?.[0] || '?').toUpperCase();

document.getElementById('logoutBtn').addEventListener('click', () => {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.location.href = 'login.html';
});


/* ── 2. API Helper ───────────────────────────────────────────── */
/**
 * Wrapper around fetch that always sends the JWT.
 * Throws on non-OK responses so callers can catch.
 */
async function api(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: {
      'Content-Type':  'application/json',
      'Authorization': `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });

  const data = await res.json();
  if (!res.ok) {
    // 401 = token expired → kick to login
    if (res.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = 'login.html';
    }
    throw new Error(data.message || 'Request failed');
  }
  return data;
}


/* ── 3. Toast Notifications ──────────────────────────────────── */
/**
 * Shows a brief floating toast at the bottom-right.
 * @param {string} msg   — Message text
 * @param {'success'|'error'|'info'} type
 * @param {number} duration — ms before auto-dismiss
 */
function toast(msg, type = 'success', duration = 3000) {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className  = `toast toast-${type}`;
  el.innerHTML  = `<span>${type === 'success' ? '✅' : type === 'error' ? '❌' : 'ℹ️'}</span> ${msg}`;
  container.appendChild(el);
  setTimeout(() => {
    el.style.transition = 'opacity 0.3s';
    el.style.opacity    = '0';
    setTimeout(() => el.remove(), 350);
  }, duration);
}


/* ── 4. State ────────────────────────────────────────────────── */
let allTasks    = [];   // Full list from server
let editingId   = null; // null = create mode, id = edit mode
let searchTimer = null; // Debounce timer for search input


/* ── 5. Render Tasks ─────────────────────────────────────────── */
/**
 * Filters allTasks by current UI controls and renders cards.
 * Also updates stat counters.
 */
function renderTasks() {
  const grid     = document.getElementById('tasksGrid');
  const search   = document.getElementById('searchInput').value.trim().toLowerCase();
  const status   = document.getElementById('filterStatus').value;
  const priority = document.getElementById('filterPriority').value;

  // Apply client-side filter (server already filtered, this handles
  // the case where socket events add tasks without a re-fetch)
  let filtered = allTasks.filter(t => {
    if (status   !== 'All' && t.status   !== status)   return false;
    if (priority !== 'All' && t.priority !== priority) return false;
    if (search && !t.title.toLowerCase().includes(search) &&
        !t.description.toLowerCase().includes(search)) return false;
    return true;
  });

  // Update stats from allTasks (not filtered)
  document.getElementById('statAll').textContent      = allTasks.length;
  document.getElementById('statPending').textContent  = allTasks.filter(t => t.status === 'Pending').length;
  document.getElementById('statProgress').textContent = allTasks.filter(t => t.status === 'In Progress').length;
  document.getElementById('statDone').textContent     = allTasks.filter(t => t.status === 'Completed').length;

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">📭</div>
        <h3>${search || status !== 'All' || priority !== 'All' ? 'No tasks match your filters' : 'No tasks yet'}</h3>
        <p>${search || status !== 'All' || priority !== 'All' ? 'Try a different search or filter' : 'Click "+ Add Task" to create your first task'}</p>
      </div>`;
    return;
  }

  grid.innerHTML = filtered.map(task => taskCardHTML(task)).join('');

  // Attach action listeners to each card
  grid.querySelectorAll('.btn-edit').forEach(btn => {
    btn.addEventListener('click', () => openEditModal(btn.dataset.id));
  });
  grid.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', () => deleteTask(btn.dataset.id));
  });
}

/** Returns the HTML string for a single task card. */
function taskCardHTML(task) {
  const statusClass = {
    'Pending':     'badge-pending',
    'In Progress': 'badge-progress',
    'Completed':   'badge-done',
  }[task.status] || 'badge-pending';

  const date = new Date(task.createdAt).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric'
  });

  return `
    <div class="task-card" data-id="${task._id}" data-status="${task.status}">
      <div class="task-card-header">
        <h3 class="task-title ${task.status === 'Completed' ? 'completed' : ''}">${escapeHtml(task.title)}</h3>
        <div class="task-actions">
          <button class="btn btn-icon btn-edit" data-id="${task._id}" title="Edit task">✏️</button>
          <button class="btn btn-icon btn-delete" data-id="${task._id}" title="Delete task">🗑️</button>
        </div>
      </div>
      ${task.description ? `<p class="task-desc">${escapeHtml(task.description)}</p>` : ''}
      <div class="task-meta">
        <span class="badge ${statusClass}">${task.status}</span>
        <span class="badge badge-priority-${task.priority}">${task.priority}</span>
        <span class="task-date">${date}</span>
      </div>
    </div>`;
}

/** Prevents XSS by escaping user-generated content. */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}


/* ── 6. Fetch Tasks from Server ──────────────────────────────── */
async function loadTasks() {
  document.getElementById('tasksGrid').innerHTML =
    '<div class="spinner-wrap"><div class="spinner"></div></div>';
  try {
    const data = await api('/api/tasks');
    allTasks   = data.tasks;
    renderTasks();
  } catch (err) {
    toast('Failed to load tasks: ' + err.message, 'error');
    document.getElementById('tasksGrid').innerHTML =
      '<div class="empty-state"><div class="empty-state-icon">⚠️</div><h3>Could not load tasks</h3><p>Check your connection and refresh.</p></div>';
  }
}


/* ── 7. Modal: Add / Edit ─────────────────────────────────────── */
const modal         = document.getElementById('taskModal');
const taskForm      = document.getElementById('taskForm');
const modalAlert    = document.getElementById('modalAlert');
const modalTitle    = document.getElementById('modalTitle');
const modalSubmitBtn = document.getElementById('modalSubmitBtn');

function openModal() {
  modal.classList.add('open');
  document.getElementById('taskTitle').focus();
  modalAlert.className = 'alert';
}

function closeModal() {
  modal.classList.remove('open');
  taskForm.reset();
  document.getElementById('taskId').value = '';
  editingId = null;
  modalTitle.textContent    = 'Add Task';
  modalSubmitBtn.textContent = 'Save Task';
  modalSubmitBtn.disabled   = false;
  modalAlert.className = 'alert';
}

function openEditModal(id) {
  const task = allTasks.find(t => t._id === id);
  if (!task) return;

  editingId = id;
  document.getElementById('taskId').value          = id;
  document.getElementById('taskTitle').value       = task.title;
  document.getElementById('taskDesc').value        = task.description || '';
  document.getElementById('taskStatus').value      = task.status;
  document.getElementById('taskPriority').value    = task.priority;
  modalTitle.textContent     = 'Edit Task';
  modalSubmitBtn.textContent = 'Update Task';
  openModal();
}

// Open/close triggers
document.getElementById('addTaskBtn').addEventListener('click', () => {
  editingId = null;
  openModal();
});
document.getElementById('modalClose').addEventListener('click',     closeModal);
document.getElementById('modalCancelBtn').addEventListener('click', closeModal);
// Click outside modal to close
modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
// Escape key
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });


/* ── 8. Form Submit (Create / Update) ────────────────────────── */
taskForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  modalAlert.className = 'alert';

  const title    = document.getElementById('taskTitle').value.trim();
  const desc     = document.getElementById('taskDesc').value.trim();
  const status   = document.getElementById('taskStatus').value;
  const priority = document.getElementById('taskPriority').value;

  if (!title) {
    modalAlert.textContent = 'Task title is required.';
    modalAlert.className   = 'alert alert-error show';
    return;
  }

  modalSubmitBtn.disabled    = true;
  modalSubmitBtn.textContent = editingId ? 'Updating…' : 'Creating…';

  try {
    if (editingId) {
      // Update existing task
      const data = await api(`/api/tasks/${editingId}`, {
        method: 'PUT',
        body:   JSON.stringify({ title, description: desc, status, priority }),
      });
      // Update local state
      allTasks = allTasks.map(t => t._id === editingId ? data.task : t);
      toast('Task updated!', 'success');
    } else {
      // Create new task
      const data = await api('/api/tasks', {
        method: 'POST',
        body:   JSON.stringify({ title, description: desc, status, priority }),
      });
      allTasks.unshift(data.task);
      toast('Task created!', 'success');
    }

    renderTasks();
    closeModal();
  } catch (err) {
    modalAlert.textContent = err.message;
    modalAlert.className   = 'alert alert-error show';
    modalSubmitBtn.disabled    = false;
    modalSubmitBtn.textContent = editingId ? 'Update Task' : 'Save Task';
  }
});


/* ── 9. Delete Task ──────────────────────────────────────────── */
async function deleteTask(id) {
  if (!confirm('Delete this task? This cannot be undone.')) return;
  try {
    await api(`/api/tasks/${id}`, { method: 'DELETE' });
    allTasks = allTasks.filter(t => t._id !== id);
    renderTasks();
    toast('Task deleted.', 'info');
  } catch (err) {
    toast('Delete failed: ' + err.message, 'error');
  }
}


/* ── 10. Search + Filter Controls ────────────────────────────── */
// Debounce search so we don't re-render on every keystroke
document.getElementById('searchInput').addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(renderTasks, 200);
});

document.getElementById('filterStatus').addEventListener('change',   renderTasks);
document.getElementById('filterPriority').addEventListener('change', renderTasks);


/* ── 11. Socket.io — Real-time Updates ───────────────────────── */
const dot   = document.getElementById('realtimeDot');
const label = document.getElementById('realtimeLabel');

const socket = io();

// Tell the server which user's room to join
socket.on('connect', () => {
  socket.emit('join', user.id);
  dot.style.background  = '#3dd68c'; // green
  label.textContent     = 'Live';
});

socket.on('disconnect', () => {
  dot.style.background = '#f05c5c'; // red
  label.textContent    = 'Offline';
});

// Task created by another tab/device
socket.on('task:created', (task) => {
  // Avoid duplicate if this tab already added it via API response
  if (!allTasks.find(t => t._id === task._id)) {
    allTasks.unshift(task);
    renderTasks();
    toast('New task added (another tab)', 'info');
  }
});

// Task updated elsewhere
socket.on('task:updated', (task) => {
  allTasks = allTasks.map(t => t._id === task._id ? task : t);
  renderTasks();
});

// Task deleted elsewhere
socket.on('task:deleted', ({ id }) => {
  allTasks = allTasks.filter(t => t._id !== id);
  renderTasks();
});


/* ── 12. Init ─────────────────────────────────────────────────── */
loadTasks();
