import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import mongoose from 'mongoose';
import { User } from '../models/index.js';
import { ApiError } from '../utils/errors.js';

export function signAccessToken(user) {
  return jwt.sign(
    { sub: String(user.id), role: user.role, email: user.email },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

function extractToken(req) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  // Support query token for EventSource (SSE) where custom headers aren't supported
  if (typeof req.query?.token === 'string' && req.query.token.trim()) {
    return req.query.token.trim();
  }
  return '';
}

export async function requireAuth(req, _res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      throw new ApiError(401, 'UNAUTHENTICATED', 'Authentication token required.');
    }

    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret);
    } catch {
      throw new ApiError(401, 'INVALID_TOKEN', 'Invalid or expired access token.');
    }

    // githubToken is select:false on the model; load it here so controllers can
    // decrypt it for the user's own GitHub quota. toJSON still strips it.
    const user = mongoose.isValidObjectId(payload.sub)
      ? await User.findById(payload.sub).select('+githubToken')
      : null;

    if (!user || !user.isActive) {
      throw new ApiError(401, 'ACCOUNT_INACTIVE', 'Account not found or disabled.');
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'UNAUTHENTICATED', 'Authentication required.'));
    }
    if (!roles.includes(req.user.role)) {
      return next(
        new ApiError(403, 'FORBIDDEN', 'You do not have permission for this action.')
      );
    }
    return next();
  };
}
