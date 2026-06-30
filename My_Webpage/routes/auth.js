import express from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { User } from '../db.js';

const router = express.Router();
export const JWT_SECRET = process.env.JWT_SECRET || 'alpha_matrix_jwt_secret_key_123';

// In-memory fallback database for when MongoDB is not running
const inMemoryUsers = {};

// Middleware to authenticate JWT token
export function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ error: 'Access token required' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid or expired token' });
    req.user = user;
    next();
  });
}

// User Registration
router.post('/register', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required' });
  }

  try {
    if (mongoose.connection.readyState === 1) {
      const existingUser = await User.findOne({ email });
      if (existingUser) {
        return res.status(400).json({ error: 'User with this email already exists' });
      }

      const user = new User({ name, email, password });
      await user.save();

      const token = jwt.sign({ id: user._id, email: user.email, name: user.name }, JWT_SECRET, { expiresIn: '7d' });
      res.status(201).json({
        token,
        user: { id: user._id, name: user.name, email: user.email, avatar: user.avatar, subscriptionPlan: user.subscriptionPlan }
      });
    } else {
      console.warn("MongoDB is disconnected. Using in-memory store for registration.");
      if (inMemoryUsers[email]) {
        return res.status(400).json({ error: 'User with this email already exists' });
      }

      const mockId = new mongoose.Types.ObjectId();
      const mockUser = { _id: mockId, name, email, password, avatar: '', subscriptionPlan: 'Free' };
      inMemoryUsers[email] = mockUser;

      const token = jwt.sign({ id: mockId, email, name }, JWT_SECRET, { expiresIn: '7d' });
      res.status(201).json({
        token,
        user: { id: mockId, name, email, avatar: '', subscriptionPlan: 'Free' }
      });
    }
  } catch (err) {
    res.status(500).json({ error: 'Registration failed: ' + err.message });
  }
});

// User Login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  try {
    if (mongoose.connection.readyState === 1) {
      const user = await User.findOne({ email });
      if (!user) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }

      const isMatch = await user.comparePassword(password);
      if (!isMatch) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }

      const token = jwt.sign({ id: user._id, email: user.email, name: user.name }, JWT_SECRET, { expiresIn: '7d' });
      res.json({
        token,
        user: { id: user._id, name: user.name, email: user.email, avatar: user.avatar, subscriptionPlan: user.subscriptionPlan }
      });
    } else {
      console.warn("MongoDB is disconnected. Using in-memory store for login.");
      const user = inMemoryUsers[email];
      if (!user || user.password !== password) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }

      const token = jwt.sign({ id: user._id, email: user.email, name: user.name }, JWT_SECRET, { expiresIn: '7d' });
      res.json({
        token,
        user: { id: user._id, name: user.name, email: user.email, avatar: user.avatar, subscriptionPlan: user.subscriptionPlan }
      });
    }
  } catch (err) {
    res.status(500).json({ error: 'Login failed: ' + err.message });
  }
});

// Forgot Password (Simulated)
router.post('/forgot-password', async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email is required' });

  try {
    if (mongoose.connection.readyState === 1) {
      const user = await User.findOne({ email });
      if (!user) return res.status(404).json({ error: 'User not found' });
    } else {
      if (!inMemoryUsers[email]) return res.status(404).json({ error: 'User not found' });
    }
    res.json({ message: 'Password reset link sent to ' + email });
  } catch (err) {
    res.status(500).json({ error: 'Error processing request' });
  }
});

// Google OAuth Login Mock
router.post('/google', async (req, res) => {
  const { token: googleToken, email, name, avatar } = req.body;
  if (!email) return res.status(400).json({ error: 'Google email is required' });

  try {
    let user;
    if (mongoose.connection.readyState === 1) {
      user = await User.findOne({ email });
      if (!user) {
        const dummyPassword = Math.random().toString(36).substring(2, 15);
        user = new User({
          name: name || email.split('@')[0],
          email,
          password: dummyPassword,
          avatar: avatar || ''
        });
        await user.save();
      }
    } else {
      console.warn("MongoDB is disconnected. Using in-memory store for Google login.");
      if (!inMemoryUsers[email]) {
        inMemoryUsers[email] = {
          _id: new mongoose.Types.ObjectId(),
          name: name || email.split('@')[0],
          email,
          password: Math.random().toString(36).substring(2, 15),
          avatar: avatar || '',
          subscriptionPlan: 'Pro (Demo)'
        };
      }
      user = inMemoryUsers[email];
    }

    const token = jwt.sign({ id: user._id, email: user.email, name: user.name }, JWT_SECRET, { expiresIn: '7d' });
    res.json({
      token,
      user: { id: user._id, name: user.name, email: user.email, avatar: user.avatar, subscriptionPlan: user.subscriptionPlan }
    });
  } catch (err) {
    res.status(500).json({ error: 'Google login failed: ' + err.message });
  }
});

// Get User Profile
router.get('/profile', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: 'Failed to retrieve profile' });
  }
});

export default router;
