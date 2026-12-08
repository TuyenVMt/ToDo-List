const express = require('express');
const { authenticate } = require('../middleware/auth');
const reminderController = require('../controllers/reminderController');

const router = express.Router();

router.use(authenticate);

router.get('/', reminderController.listReminders);
router.get('/due', reminderController.listDueReminders);
router.patch('/:id/sent', reminderController.markReminderSent);
router.delete('/:id', reminderController.deleteReminder);

module.exports = router;
