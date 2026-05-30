function requestLogger(req, res, next) {
  const start = process.hrtime();
  const timestamp = new Date().toISOString();

  // Once request finishes, log details
  res.on('finish', () => {
    const diff = process.hrtime(start);
    const timeInMs = ((diff[0] * 1e9 + diff[1]) / 1e6).toFixed(2);
    
    console.log(`[${timestamp}] ${req.method} ${req.originalUrl} - Status: ${res.statusCode} - Time: ${timeInMs}ms`);
  });

  next();
}

module.exports = requestLogger;
