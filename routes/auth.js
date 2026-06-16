/**
 * routes/auth.js
 * Authentication routes:
 *   POST /api/auth/register  — Create new account
 *   POST /api/auth/login     — Login and receive JWT
 *   GET  /api/auth/me        — Get current user (protected)
 */

const express = require('express');
const jwt     = require('jsonwebtoken');
const User    = require('../models/User');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// ── Helper: sign a JWT for a given user ID ───────────────────
const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '7d' });

// ── POST /api/auth/register ──────────────────────────────────
router.post('/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;

    // Basic input validation
    if (!username || !email || !password) {
      return res.status(400).json({ message: 'All fields are required.' });
    }

    // Check for existing email
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ message: 'Email already registered.' });
    }

    // Create user — password is hashed by the pre-save hook in User model
    const user = await User.create({ username, email, password });

    const token = signToken(user._id);

    res.status(201).json({
      message: 'Registration successful.',
      token,
      user: { id: user._id, username: user.username, email: user.email },
    });
  } catch (err) {
    // Handle Mongoose validation errors cleanly
    if (err.name === 'ValidationError') {
      const messages = Object.values(err.errors).map((e) => e.message);
      return res.status(400).json({ message: messages.join(', ') });
    }
    console.error('Register error:', err);
    res.status(500).json({ message: 'Server error during registration.' });
  }
});

// ── POST /api/auth/login ─────────────────────────────────────
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    // Find user (email stored lowercase)
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      // Use the same message for both "not found" and "wrong password"
      // to prevent user enumeration attacks
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    // Compare hashed password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = signToken(user._id);

    res.json({
      message: 'Login successful.',
      token,
      user: { id: user._id, username: user.username, email: user.email },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ message: 'Server error during login.' });
  }
});

// ── GET /api/auth/me (protected) ─────────────────────────────
router.get('/me', authMiddleware, async (req, res) => {
  res.json({ user: req.user });
});

module.exports = router;
