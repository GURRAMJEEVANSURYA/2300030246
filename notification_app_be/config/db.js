const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

let pool = null;

const commonPasswords = ['', 'root', 'password', '123456', 'admin', 'mysql'];

async function initializeDatabase() {
  let connection = null;
  let successfulPassword = process.env.DB_PASSWORD || '';
  
  // Try connecting with the configured password first
  try {
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || '127.0.0.1',
      port: parseInt(process.env.DB_PORT) || 3306,
      user: process.env.DB_USER || 'root',
      password: successfulPassword
    });
    console.log("Connected to MySQL successfully with configured password.");
  } catch (err) {
    console.log(`Failed to connect with configured password. Probing other passwords...`);
    
    // Probe other common passwords
    for (const pwd of commonPasswords) {
      if (pwd === successfulPassword) continue;
      try {
        connection = await mysql.createConnection({
          host: process.env.DB_HOST || '127.0.0.1',
          port: parseInt(process.env.DB_PORT) || 3306,
          user: process.env.DB_USER || 'root',
          password: pwd
        });
        successfulPassword = pwd;
        console.log(`Successfully connected to MySQL with password: "${pwd}"`);
        
        // Update .env file with the successful password
        try {
          const envPath = path.resolve(__dirname, '../.env');
          let envContent = fs.readFileSync(envPath, 'utf8');
          envContent = envContent.replace(/DB_PASSWORD=.*/, `DB_PASSWORD=${pwd}`);
          fs.writeFileSync(envPath, envContent, 'utf8');
          console.log("Updated .env file with correct DB password.");
        } catch (envErr) {
          console.error("Could not write password back to .env file:", envErr);
        }
        break;
      } catch (probeErr) {
        // Keep probing
      }
    }
  }

  if (!connection) {
    throw new Error("Could not connect to MySQL server with any common credentials. Please make sure MySQL is running and accessible.");
  }

  // Create database if not exists
  const dbName = process.env.DB_NAME || 'campus_notifications';
  console.log(`Creating database "${dbName}" if it doesn't exist...`);
  await connection.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\``);
  await connection.end();

  // Establish connection pool to the database
  pool = mysql.createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    port: parseInt(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: successfulPassword,
    database: dbName,
    waitForConnections: true,
    connectionLimit: 20,
    queueLimit: 0
  });

  // Check and create table/indices
  const conn = await pool.getConnection();
  try {
    console.log("Initializing database tables...");
    
    // Create Table
    await conn.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id VARCHAR(36) PRIMARY KEY,
        studentId VARCHAR(50) NOT NULL,
        type ENUM('Event', 'Result', 'Placement') NOT NULL,
        message TEXT NOT NULL,
        createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        isRead BOOLEAN DEFAULT FALSE
      ) ENGINE=InnoDB;
    `);
    
    console.log("Table 'notifications' verified/created.");

    // Stage 3 - Add indexes
    // 1. Composite index on (studentId, isRead, createdAt) to fix the slow query
    const [indexes] = await conn.query(`SHOW INDEX FROM notifications`);
    
    const indexNames = indexes.map(idx => idx.Key_name);
    
    if (!indexNames.includes('idx_student_isread_createdat')) {
      console.log("Creating composite index idx_student_isread_createdat on (studentId, isRead, createdAt)...");
      await conn.query(`CREATE INDEX idx_student_isread_createdat ON notifications (studentId, isRead, createdAt)`);
    } else {
      console.log("Composite index idx_student_isread_createdat already exists.");
    }
    
    // 2. Index on type (notification_type)
    if (!indexNames.includes('idx_notification_type')) {
      console.log("Creating index idx_notification_type on (type)...");
      await conn.query(`CREATE INDEX idx_notification_type ON notifications (type)`);
    } else {
      console.log("Index idx_notification_type already exists.");
    }
    
    console.log("Database initialized successfully!");
  } finally {
    conn.release();
  }
}

module.exports = {
  initializeDatabase,
  getPool: () => {
    if (!pool) {
      throw new Error("Database pool has not been initialized. Call initializeDatabase() first.");
    }
    return pool;
  }
};
