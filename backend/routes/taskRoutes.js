const express = require('express');
const { authenticate } = require('../middleware/auth');
const taskController = require('../controllers/taskController');
const subtaskController = require('../controllers/subtaskController');
const reminderController = require('../controllers/reminderController');

const router = express.Router();

router.use(authenticate);

// Aggregate & batch endpoints (must come before /:id)
router.get('/stats', taskController.getStats);
router.patch('/reorder', taskController.reorderTasks);
router.delete('/trash/empty', taskController.emptyTrash);

// Task CRUD
router.get('/', taskController.listTasks);
router.post('/', taskController.createTask);
router.get('/:id', taskController.getTaskById);
router.put('/:id', taskController.updateTask);
router.patch('/:id/status', taskController.updateTaskStatus);
router.patch('/:id/archive', taskController.archiveTask);
router.patch('/:id/restore', taskController.restoreTask);
router.delete('/:id', taskController.deleteTask);

// Subtasks nested under a task
router.post('/:taskId/subtasks', subtaskController.createSubtask);
router.put('/:taskId/subtasks/:subtaskId', subtaskController.updateSubtask);
router.delete('/:taskId/subtasks/:subtaskId', subtaskController.deleteSubtask);

// Reminders nested under a task
router.post('/:taskId/reminders', reminderController.createReminder);

module.exports = router;
