const jwt = require('jsonwebtoken');
const User = require('../models/User');
const dotenv = require('dotenv');
dotenv.config();

// Short TTL cache to avoid hitting MongoDB Atlas for the same user on every parallel API call
const USER_CACHE_TTL_MS = 30000;
const userCache = new Map();

const invalidateAuthCache = (userId) => {
  if (userId) userCache.delete(String(userId));
};

const auth = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({ message: 'No token, authorization denied' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.userId;

    const cached = userCache.get(String(decoded.userId));
    let user = cached && cached.expiresAt > Date.now() ? cached.user : null;

    if (!user) {
      user = await User.findById(decoded.userId).select('-password').lean();
      if (!user) {
        return res.status(401).json({ message: 'Token is not valid' });
      }
      userCache.set(String(decoded.userId), {
        user,
        expiresAt: Date.now() + USER_CACHE_TTL_MS
      });
    }

    if (!user.isActive) {
      userCache.delete(String(decoded.userId));
      return res.status(401).json({ message: 'Account is deactivated' });
    }

    req.user = user;
    req.userRole = user.role;
    next();
  } catch (error) {
    console.error('Auth middleware error:', error.message);
    res.status(401).json({ message: 'Token is not valid' });
  }
};

auth.requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({ message: 'Access denied for your role' });
  }
  next();
};

auth.invalidateCache = invalidateAuthCache;

module.exports = auth;
