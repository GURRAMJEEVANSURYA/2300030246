const { v4: uuidv4 } = require('uuid');
const db = require('../config/db');
const cache = require('../config/cache');
const authService = require('../services/auth');

// Helper to sleep/delay (used for batch throttling and email retries)
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// Simulated Email API with failure probability and exponential backoff retry
async function sendEmailWithRetry(email, subject, body, maxRetries = 3) {
  let attempt = 1;
  let delay = 100; // start with 100ms
  
  while (attempt <= maxRetries) {
    try {
      // Simulate random network failures (5% chance)
      if (Math.random() < 0.05) {
        throw new Error("SMTP connection timeout");
      }
      
      // Simulate email sending API latency (2-5ms)
      await sleep(Math.floor(Math.random() * 3) + 2);
      return true; // Success!
    } catch (error) {
      if (attempt === maxRetries) {
        // Failed after all retries, log and proceed (graceful failure)
        console.error(`Email delivery failed to ${email} after ${maxRetries} attempts.`);
        return false;
      }
      // Exponential backoff sleep
      await sleep(delay);
      delay *= 2;
      attempt++;
    }
  }
}

// REST Controllers
exports.sendNotification = async (req, res) => {
  const { studentId, type, message } = req.body;

  // Schema Validation
  if (!studentId || !type || !message) {
    return res.status(400).json({ error: "Missing required fields: studentId, type, message" });
  }

  const validTypes = ['Event', 'Result', 'Placement'];
  if (!validTypes.includes(type)) {
    return res.status(400).json({ error: `Invalid type. Must be one of: ${validTypes.join(', ')}` });
  }

  const id = uuidv4();
  const timestamp = new Date();
  const isRead = false;

  try {
    const pool = db.getPool();
    
    // Insert into database
    await pool.query(
      `INSERT INTO notifications (id, studentId, type, message, createdAt, isRead) VALUES (?, ?, ?, ?, ?, ?)`,
      [id, studentId, type, message, timestamp, isRead]
    );

    const newNotification = { id, studentId, type, message, timestamp, isRead };

    // Invalidate caches
    await cache.del(`notifications:${studentId}:*`);
    await cache.del('notifications:all:*');

    // Real-time Push via Socket.io
    const io = req.app.get('socketio');
    if (io) {
      // Push to specific student if connected, and broadcast
      io.to(`student:${studentId}`).emit('new-notification', newNotification);
      io.emit('notification-added', newNotification);
    }

    return res.status(201).json(newNotification);
  } catch (error) {
    console.error("Error in sendNotification:", error);
    return res.status(500).json({ error: "Internal Server Error" });
  }
};

exports.getStudentNotifications = async (req, res) => {
  const { studentId } = req.params;
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const offset = (page - 1) * limit;

  try {
    // Check Cache
    const cacheKey = `notifications:${studentId}:page:${page}:limit:${limit}`;
    const cachedData = await cache.get(cacheKey);
    if (cachedData) {
      return res.status(200).json({ ...cachedData, cached: true });
    }

    const pool = db.getPool();

    // High performance query utilizing the composite index (studentId, isRead, createdAt)
    // Avoids full table scans by searching by studentId
    const [rows] = await pool.query(
      `SELECT id, studentId, type, message, createdAt as timestamp, isRead 
       FROM notifications 
       WHERE studentId = ? 
       ORDER BY createdAt DESC 
       LIMIT ? OFFSET ?`,
      [studentId, limit, offset]
    );

    // Get total count for pagination metadata
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) as total FROM notifications WHERE studentId = ?`,
      [studentId]
    );

    const result = {
      notifications: rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    };

    // Cache results for 30 seconds
    await cache.set(cacheKey, result, 30);

    return res.status(200).json({ ...result, cached: false });
  } catch (error) {
    console.error("Error in getStudentNotifications:", error);
    return res.status(500).json({ error: "Internal Server Error" });
  }
};

exports.getAllNotifications = async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const offset = (page - 1) * limit;

  try {
    // Check Cache
    const cacheKey = `notifications:all:page:${page}:limit:${limit}`;
    const cachedData = await cache.get(cacheKey);
    if (cachedData) {
      return res.status(200).json({ ...cachedData, cached: true });
    }

    const pool = db.getPool();

    const [rows] = await pool.query(
      `SELECT id, studentId, type, message, createdAt as timestamp, isRead 
       FROM notifications 
       ORDER BY createdAt DESC 
       LIMIT ? OFFSET ?`,
      [limit, offset]
    );

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) as total FROM notifications`
    );

    const result = {
      notifications: rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    };

    // Cache results for 30 seconds
    await cache.set(cacheKey, result, 30);

    return res.status(200).json({ ...result, cached: false });
  } catch (error) {
    console.error("Error in getAllNotifications:", error);
    return res.status(500).json({ error: "Internal Server Error" });
  }
};

// Stage 3 Specific Optimized Query:
// "Only students with Placement type in last 7 days query"
exports.getRecentPlacementStudents = async (req, res) => {
  try {
    const pool = db.getPool();
    console.log("Executing optimized Placement query for last 7 days...");
    const [rows] = await pool.query(
      `SELECT DISTINCT studentId 
       FROM notifications 
       WHERE type = 'Placement' 
         AND createdAt >= NOW() - INTERVAL 7 DAY`
    );
    const studentIds = rows.map(r => r.studentId);
    return res.status(200).json({
      count: studentIds.length,
      studentIds
    });
  } catch (error) {
    console.error("Error in getRecentPlacementStudents:", error);
    return res.status(500).json({ error: "Internal Server Error" });
  }
};

// Stage 5: Bulk Notification System
// We will trigger this in the background so the HTTP request returns instantly!
const bulkJobs = {}; // Keep track of active bulk jobs

exports.notifyAllStudents = async (req, res) => {
  const { type, message } = req.body;

  if (!type || !message) {
    return res.status(400).json({ error: "Missing required fields: type, message" });
  }

  const validTypes = ['Event', 'Result', 'Placement'];
  if (!validTypes.includes(type)) {
    return res.status(400).json({ error: `Invalid type. Must be one of: ${validTypes.join(', ')}` });
  }

  const jobId = uuidv4();
  
  bulkJobs[jobId] = {
    id: jobId,
    type,
    message,
    status: 'processing',
    progress: 0,
    total: 50000,
    processed: 0,
    failures: 0,
    startTime: new Date()
  };

  // Start background processing
  processBulkNotifications(jobId, type, message, req.app.get('socketio'));

  return res.status(202).json({
    message: "Bulk notification process initiated.",
    jobId,
    statusUrl: `/api/notifications/bulk-status/${jobId}`
  });
};

exports.getBulkJobStatus = (req, res) => {
  const { jobId } = req.params;
  const job = bulkJobs[jobId];
  if (!job) {
    return res.status(404).json({ error: "Bulk job not found." });
  }
  return res.status(200).json(job);
};

// Background processor
async function processBulkNotifications(jobId, type, message, io) {
  const job = bulkJobs[jobId];
  const batchSize = 500;
  const totalStudents = job.total;
  
  console.log(`Starting bulk job ${jobId} for ${totalStudents} students in batches of ${batchSize}...`);
  
  // Invalidate caches
  await cache.flush();

  const pool = db.getPool();
  const timestamp = new Date();

  // We process in chunks of 500 to avoid memory overloading and pool blockages
  for (let i = 0; i < totalStudents; i += batchSize) {
    const currentBatchLimit = Math.min(batchSize, totalStudents - i);
    const batchPromises = [];
    const dbInsertRows = [];

    for (let j = 0; j < currentBatchLimit; j++) {
      const studentIndex = i + j + 1;
      const studentId = `STU${String(studentIndex).padStart(5, '0')}`;
      const email = `student${studentIndex}@campus.edu`;
      const id = uuidv4();

      // Promise for Email Sending
      const emailPromise = sendEmailWithRetry(
        email, 
        `New Campus ${type} Notification`, 
        message
      ).then(success => {
        if (!success) job.failures++;
      });

      batchPromises.push(emailPromise);

      // Row for SQL Batch Insert
      dbInsertRows.push([id, studentId, type, message, timestamp, false]);
    }

    // 1. Send all emails in the batch concurrently
    await Promise.all(batchPromises);

    // 2. Fast Bulk Database Insert (much faster than individual inserts)
    try {
      await pool.query(
        `INSERT INTO notifications (id, studentId, type, message, createdAt, isRead) VALUES ?`,
        [dbInsertRows]
      );
    } catch (dbErr) {
      console.error(`Bulk DB insert failed for index range ${i} - ${i + currentBatchLimit}:`, dbErr);
      job.failures += dbInsertRows.length;
    }

    // Update progress
    job.processed += currentBatchLimit;
    job.progress = Math.round((job.processed / totalStudents) * 100);

    // Emit live progress via WebSockets
    if (io) {
      io.emit('bulk-job-progress', {
        jobId,
        progress: job.progress,
        processed: job.processed,
        total: totalStudents,
        failures: job.failures,
        status: job.progress === 100 ? 'completed' : 'processing'
      });
    }

    // Brief yield/delay to avoid CPU choking (5ms)
    await sleep(5);
  }

  job.status = 'completed';
  job.endTime = new Date();
  const durationSec = ((job.endTime - job.startTime) / 1000).toFixed(2);
  console.log(`Bulk job ${jobId} completed in ${durationSec}s. Successes: ${job.processed - job.failures}, Failures: ${job.failures}`);
}

// Stage 6: Priority Inbox Algorithm
exports.getPriorityInbox = async (req, res) => {
  try {
    // 1. Fetch token from token manager
    const token = await authService.getAccessToken();
    
    // 2. Query the external API (external API limit is at most 10)
    const limit = 10;
    const externalUrl = `http://4.224.186.213/evaluation-service/notifications?limit=${limit}&page=1`;

    const response = await fetch(externalUrl, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    if (response.status === 401) {
      // Force refresh token and try once more
      console.warn("External API unauthorized (401), force-refreshing Bearer token...");
      const refreshedToken = await authService.getAccessToken(true);
      
      const retryResponse = await fetch(externalUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${refreshedToken}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (!retryResponse.ok) {
        throw new Error(`External API failed after token renewal: ${retryResponse.statusText}`);
      }
      return processExternalNotifications(await retryResponse.json(), res);
    }

    if (!response.ok) {
      throw new Error(`External API returned error ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();
    return processExternalNotifications(data, res);

  } catch (error) {
    console.error("Priority Inbox error:", error.message);
    
    // Graceful error recovery: return dummy priority list or cached priority list
    return res.status(200).json({
      error: true,
      message: "Failed to fetch from external API. Returning mock priority inbox.",
      notifications: getMockPriorityInbox()
    });
  }
};

function processExternalNotifications(data, res) {
  const rawNotifications = data.notifications || [];
  const now = Date.now();

  // Rank notifications: weight + recency score
  // weight: Placement = 3, Result = 2, Event = 1
  // recency score: 1 / (1 + hours elapsed)
  const ranked = rawNotifications.map(item => {
    const type = item.Type || 'Event';
    const timestampStr = item.Timestamp || new Date().toISOString();
    const timeDiffMs = now - new Date(timestampStr).getTime();
    
    // Convert ms to hours
    const hoursElapsed = Math.max(0, timeDiffMs / 3600000);
    
    // Recency score decays from 1.0 down towards 0
    const recencyScore = 1 / (1 + hoursElapsed);
    
    // Type weight
    let typeWeight = 1;
    if (type === 'Placement') typeWeight = 3;
    else if (type === 'Result') typeWeight = 2;

    const score = typeWeight * 10 + recencyScore; // weigh type category heavily, then sub-rank by time

    return {
      id: item.ID,
      type: type,
      message: item.Message,
      timestamp: timestampStr,
      isRead: false,
      priorityScore: score
    };
  });

  // Sort by priorityScore desc
  ranked.sort((a, b) => b.priorityScore - a.priorityScore);

  // Return the top 10
  const top10 = ranked.slice(0, 10);
  return res.status(200).json({
    notifications: top10,
    totalFetched: rawNotifications.length
  });
}

function getMockPriorityInbox() {
  return [
    { id: "mock-1", type: "Placement", message: "Google Off-campus drive details inside!", timestamp: new Date().toISOString(), isRead: false, priorityScore: 31 },
    { id: "mock-2", type: "Placement", message: "Microsoft hiring schedule updated", timestamp: new Date(Date.now() - 3600000).toISOString(), isRead: false, priorityScore: 30.5 },
    { id: "mock-3", type: "Result", message: "Compiler Design semester grades published", timestamp: new Date().toISOString(), isRead: false, priorityScore: 21 },
    { id: "mock-4", type: "Result", message: "Web Development lab exam results", timestamp: new Date(Date.now() - 7200000).toISOString(), isRead: false, priorityScore: 20.3 },
    { id: "mock-5", type: "Event", message: "Annual Tech Fest 'Inertia' registration open", timestamp: new Date().toISOString(), isRead: false, priorityScore: 11 }
  ];
}
