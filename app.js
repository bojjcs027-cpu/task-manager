/**
 * app.js — Main Entry Point
 * Sets up Express server, MongoDB connection, Socket.io,
 * and mounts all API routes.
 */

const express   = require('express');
const http      = require('http');
const { Server } = require('socket.io');
const mongoose  = require('mongoose');
const cors      = require('cors');
const path      = require('path');

require('dotenv').config();
console.log("MONGO_URI =", process.env.MONGO_URI)

const authRoutes = require('./routes/auth');
const taskRoutes = require('./routes/tasks');

const app    = express();
const server = http.createServer(app);          // Wrap in http.Server for Socket.io
const io     = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST', 'PUT', 'DELETE'] }
});

// ── Middleware ───────────────────────────────────────────────
app.use(cors());
app.use(express.json());                         // Parse JSON request bodies
app.use(express.static(__dirname)); // Serve frontend files

// ── Make io accessible inside route handlers via req.io ─────
app.use((req, _res, next) => { req.io = io; next(); });

// ── API Routes ───────────────────────────────────────────────
app.use('/api/auth',  authRoutes);
app.use('/api/tasks', taskRoutes);

// ── Catch-all: serve login page for unknown routes ───────────
app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'login.html'));
});

// ── Global error handler ─────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error('Unhandled error:', err.stack);
  res.status(500).json({ message: 'Internal server error' });
});

// ── Socket.io connection ─────────────────────────────────────
io.on('connection', (socket) => {
  console.log(`🔌 Socket connected: ${socket.id}`);

  // Each authenticated user joins their own room (userId sent from client)
  socket.on('join', (userId) => {
    socket.join(userId);
    console.log(`   User ${userId} joined their room`);
  });

  socket.on('disconnect', () => {
    console.log(`❌ Socket disconnected: ${socket.id}`);
  });
});

// ── MongoDB Connection ───────────────────────────────────────
const PORT     = process.env.PORT     || 5000;
const MONGO_URI = process.env.MONGO_URI;

mongoose
  .connect(MONGO_URI)
  .then(() => {
    console.log('✅ MongoDB connected');
    server.listen(PORT, () =>
      console.log(`🚀 Server running at http://localhost:${PORT}`)
    );
  })
  .catch((err) => {
    console.error('FULL ERROR:', err);
    process.exit(1);
  });

module.exports = { app, io };
