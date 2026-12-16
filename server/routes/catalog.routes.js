const router = require('express').Router();
const ctrl = require('../controllers/catalog.controller');
const { authenticate } = require('../middleware/auth.middleware');

router.use(authenticate);

router.get('/', ctrl.getCatalog);
router.post('/universities', ctrl.createUniversity);
router.put('/universities/:id', ctrl.updateUniversity);
router.delete('/universities/:id', ctrl.deleteUniversity);
router.post('/programs', ctrl.createProgram);
router.put('/programs/:id', ctrl.updateProgram);
router.delete('/programs/:id', ctrl.deleteProgram);
router.post('/programs/:id/tasks', ctrl.createTask);
router.post('/programs/:id/tasks/defaults', ctrl.addDefaultTasks);
router.put('/tasks/:id', ctrl.updateTask);
router.delete('/tasks/:id', ctrl.deleteTask);
router.post('/visits', ctrl.createVisit);
router.put('/visits/:id', ctrl.updateVisit);
router.delete('/visits/:id', ctrl.deleteVisit);
router.post('/open-days', ctrl.createOpenDay);
router.put('/open-days/:id', ctrl.updateOpenDay);
router.delete('/open-days/:id', ctrl.deleteOpenDay);

module.exports = router;
