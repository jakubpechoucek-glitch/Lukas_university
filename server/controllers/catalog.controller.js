const service = require('../services/catalog.service');
const { handle, idParam } = require('../utils/handle');

module.exports = {
  getCatalog: handle(() => service.getCatalog()),
  createUniversity: handle((req) => service.createUniversity(req.body), { status: 201 }),
  updateUniversity: handle((req) => service.updateUniversity(idParam(req), req.body)),
  deleteUniversity: handle((req) => service.deleteUniversity(idParam(req)), { status: 204 }),
  createProgram: handle((req) => service.createProgram(req.body), { status: 201 }),
  updateProgram: handle((req) => service.updateProgram(idParam(req), req.body)),
  deleteProgram: handle((req) => service.deleteProgram(idParam(req)), { status: 204 }),
  addDefaultTasks: handle((req) => service.addDefaultTasks(idParam(req))),
  createTask: handle((req) => service.createTask(idParam(req), req.body), { status: 201 }),
  updateTask: handle((req) => service.updateTask(idParam(req), req.body)),
  deleteTask: handle((req) => service.deleteTask(idParam(req)), { status: 204 }),
  createVisit: handle((req) => service.createVisit(req.body), { status: 201 }),
  updateVisit: handle((req) => service.updateVisit(idParam(req), req.body)),
  deleteVisit: handle((req) => service.deleteVisit(idParam(req)), { status: 204 }),
  createOpenDay: handle((req) => service.createOpenDay(req.body), { status: 201 }),
  updateOpenDay: handle((req) => service.updateOpenDay(idParam(req), req.body)),
  deleteOpenDay: handle((req) => service.deleteOpenDay(idParam(req)), { status: 204 }),
};
