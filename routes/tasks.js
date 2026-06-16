/**
 * routes/tasks.js
 * Task CRUD routes (all protected by authMiddleware):
 *   GET    /api/tasks        — List user's tasks (filter + search)
 *   POST   /api/tasks        — Create a task
 *   PUT    /api/tasks/:id    — Update a task
 *   DELETE /api/tasks/:id    — Delete a task
 *
 * After each mutation, a Socket.io event is emitted to the
 * user's private room so all their open tabs stay in sync.
 */

const express        = require('express');
const Task           = require('../models/Task');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// All task routes require a valid JWT
router.use(authMiddleware);

// ── GET /api/tasks ───────────────────────────────────────────
// Supports ?status=Pending|In Progress|Completed
//           &search=<text>
//           &priority=Low|Medium|High
router.get('/', async (req, res) => {
  try {
    const { status, search, priority } = req.query;

    // Build filter — always scope to the logged-in user
    const filter = { createdBy: req.user._id };

    if (status   && status   !== 'All') filter.status   = status;
    if (priority && priority !== 'All') filter.priority = priority;

    // Text search on title and description (case-insensitive)
    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or  = [{ title: regex }, { description: regex }];
    }

    const tasks = await Task.find(filter).sort({ createdAt: -1 });

    res.json({ tasks, total: tasks.length });
  } catch (err) {
    console.error('Get tasks error:', err);
    res.status(500).json({ message: 'Failed to fetch tasks.' });
  }
});

// ── POST /api/tasks ──────────────────────────────────────────
router.post('/', async (req, res) => {
  try {
    const { title, description, status, priority } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ message: 'Task title is required.' });
    }

    const task = await Task.create({
      title:       title.trim(),
      description: description?.trim() || '',
      status:      status   || 'Pending',
      priority:    priority || 'Medium',
      createdBy:   req.user._id,
    });

    // Emit real-time event to user's Socket.io room
    req.io.to(req.user._id.toString()).emit('task:created', task);

    res.status(201).json({ message: 'Task created.', task });
  } catch (err) {
    if (err.name === 'ValidationError') {
      const messages = Object.values(err.errors).map((e) => e.message);
      return res.status(400).json({ message: messages.join(', ') });
    }
    console.error('Create task error:', err);
    res.status(500).json({ message: 'Failed to create task.' });
  }
});

// ── PUT /api/tasks/:id ───────────────────────────────────────
router.put('/:id', async (req, res) => {
  try {
    const { title, description, status, priority } = req.body;

    // Find task and ensure it belongs to the requesting user
    const task = await Task.findOne({ _id: req.params.id, createdBy: req.user._id });

    if (!task) {
      return res.status(404).json({ message: 'Task not found or access denied.' });
    }

    // Only update fields that were actually sent
    if (title       !== undefined) task.title       = title.trim();
    if (description !== undefined) task.description = description.trim();
    if (status      !== undefined) task.status      = status;
    if (priority    !== undefined) task.priority    = priority;

    await task.save();

    // Notify all open tabs of the update
    req.io.to(req.user._id.toString()).emit('task:updated', task);

    res.json({ message: 'Task updated.', task });
  } catch (err) {
    if (err.name === 'ValidationError') {
      const messages = Object.values(err.errors).map((e) => e.message);
      return res.status(400).json({ message: messages.join(', ') });
    }
    console.error('Update task error:', err);
    res.status(500).json({ message: 'Failed to update task.' });
  }
});

// ── DELETE /api/tasks/:id ────────────────────────────────────
router.delete('/:id', async (req, res) => {
  try {
    const task = await Task.findOneAndDelete({
      _id:       req.params.id,
      createdBy: req.user._id,
    });

    if (!task) {
      return res.status(404).json({ message: 'Task not found or access denied.' });
    }

    // Notify all tabs that this task was removed
    req.io.to(req.user._id.toString()).emit('task:deleted', { id: req.params.id });

    res.json({ message: 'Task deleted.' });
  } catch (err) {
    console.error('Delete task error:', err);
    res.status(500).json({ message: 'Failed to delete task.' });
  }
});

module.exports = router;
