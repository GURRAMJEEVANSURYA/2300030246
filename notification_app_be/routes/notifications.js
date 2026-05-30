const express = require('express');
const router = express.Router();
const controller = require('../controllers/notificationsController');

// Stage 1 REST API endpoints
router.post('/send', controller.sendNotification);
router.get('/all', controller.getAllNotifications);
router.get('/:studentId', controller.getStudentNotifications);

// Stage 3 Optimized Filter endpoint
router.get('/filter/recent-placements', controller.getRecentPlacementStudents);

// Stage 5 Bulk Notification Trigger
router.post('/notify-all', controller.notifyAllStudents);
router.get('/bulk-status/:jobId', controller.getBulkJobStatus);

// Stage 6 Priority Inbox Ranker
router.get('/external/priority', controller.getPriorityInbox);

module.exports = router;
