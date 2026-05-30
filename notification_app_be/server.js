const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
require('dotenv').config();

const db = require('./config/db');
const cache = require('./config/cache');
const loggingMiddleware = require('./middleware/logging');
const notificationRoutes = require('./routes/notifications');

const app = express();
const server = http.createServer(app);

// Configure WebSockets with CORS
const io = socketIo(server, {
  cors: {
    origin: "*", // Adjust for specific production frontend domains in production
    methods: ["GET", "POST"]
  }
});

// Pass Socket.io to Express App instance for access inside controllers
app.set('socketio', io);

// Global Middlewares
app.use(cors());
app.use(express.json());
app.use(loggingMiddleware);

// Health Check
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date(),
    redis: cache.isUsingRedis() ? 'connected' : 'fallback_memory'
  });
});

// API Routes
app.use('/api/notifications', notificationRoutes);

// Socket.io Real-time Event Handling
io.on('connection', (socket) => {
  console.log(`Socket connected: ${socket.id}`);

  // Students can subscribe to their own ID-specific room for targeted notifications
  socket.on('subscribe', (studentId) => {
    if (studentId) {
      const room = `student:${studentId}`;
      socket.join(room);
      console.log(`Socket ${socket.id} subscribed to room: ${room}`);
    }
  });

  socket.on('unsubscribe', (studentId) => {
    if (studentId) {
      const room = `student:${studentId}`;
      socket.leave(room);
      console.log(`Socket ${socket.id} unsubscribed from room: ${room}`);
    }
  });

  socket.on('disconnect', () => {
    console.log(`Socket disconnected: ${socket.id}`);
  });
});

// Server Initialization
const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    // 1. Initialize self-healing Database Setup
    await db.initializeDatabase();
    
    // 2. Initialize Cache Connection (Redis with fallback)
    cache.initializeCache();

    // 3. Bind Listener
    server.listen(PORT, () => {
      console.log(`===================================================`);
      console.log(`🚀 Campus Notification Server running on port ${PORT}`);
      console.log(`👉 Access URL: http://localhost:${PORT}`);
      console.log(`===================================================`);
    });
  } catch (err) {
    console.error("FATAL: Failed to start the backend server:", err.message);
    process.exit(1);
  }
}

startServer();
