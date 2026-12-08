const express = require('express');
const { authenticate } = require('../middleware/auth');
const categoryController = require('../controllers/categoryController');

const router = express.Router();

router.use(authenticate);

router.get('/', categoryController.listCategories);
router.post('/', categoryController.createCategory);
router.put('/:id', categoryController.updateCategory);
router.delete('/:id', categoryController.deleteCategory);

module.exports = router;
