const express = require('express');
const cors = require('cors');
const path = require('path');
const { testConnection } = require('./config/db');
const studentRoutes = require('./routes/studentRoutes');
const roomRoutes = require('./routes/roomRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const buildingRoutes = require('./routes/buildingRoutes');
const floorRoutes = require('./routes/floorRoutes');
const allocationRoutes = require('./routes/allocationRoutes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();

const allowedOrigin = process.env.CORS_ORIGIN || 'http://localhost:5173';
app.use(
  cors({
    origin: allowedOrigin,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use(express.json());

app.get('/api/health', async (req, res) => {
  try {
    const dbInfo = await testConnection();
    return res.json({
      success: true,
      status: 'ok',
      express: 'connected',
      postgresql: 'connected',
      database: dbInfo.database,
      user: dbInfo.user,
      server_time: dbInfo.server_time,
      message: 'Express API and PostgreSQL database are connected.',
    });
  } catch (err) {
    return res.status(503).json({
      success: false,
      status: 'error',
      express: 'connected',
      postgresql: 'disconnected',
      code: err.code || null,
      error: err.message || 'Unknown PostgreSQL connection error.',
      message: 'Express API is running, but PostgreSQL connection failed.',
    });
  }
});

app.use('/api/students', studentRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/buildings', buildingRoutes);
app.use('/api/floors', floorRoutes);
app.use('/api/allocations', allocationRoutes);
// Serve React frontend
app.use(express.static(path.join(__dirname, '../dist')));

// React frontend routes
app.get(/^\/(?!api\/).*/, (req, res) => {
  res.sendFile(path.join(__dirname, '../dist/index.html'));
});

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
