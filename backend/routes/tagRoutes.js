const express = require('express');
const { authenticate } = require('../middleware/auth');
const tagController = require('../controllers/tagController');

const router = express.Router();

router.use(authenticate);

router.get('/', tagController.listTags);
router.post('/', tagController.createTag);
router.put('/:id', tagController.updateTag);
router.delete('/:id', tagController.deleteTag);

module.exports = router;
