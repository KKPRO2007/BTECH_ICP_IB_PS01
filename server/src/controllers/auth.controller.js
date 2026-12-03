import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/index.js';
import { env } from '../config/env.js';
import { signAccessToken } from '../middlewares/auth.middleware.js';
import { encryptToken } from '../utils/crypto.js';
import { ApiError, ok } from '../utils/errors.js';

function sanitizeUser(user) {
  return {
    id: String(user.id),
    name: user.name,
    email: user.email,
    role: user.role,
    githubUsername: user.githubUsername || '',
    isActive: user.isActive,
  };
}

export async function register(req, res, next) {
  try {
    const { name, password } = req.body;
    const email = String(req.body.email).toLowerCase();
    const existing = await User.exists({ email });
    if (existing) {
      throw new ApiError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email,
      passwordHash,
      role: 'CREATOR',
      isActive: true,
    });

    const accessToken = signAccessToken(user);
    return ok(
      res,
      { user: sanitizeUser(user), accessToken },
      'Account created successfully.',
      201
    );
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { password } = req.body;
    const email = String(req.body.email).toLowerCase();
    // passwordHash is select:false, so it must be requested explicitly
    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user || !user.passwordHash) {
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }
    if (!user.isActive) {
      throw new ApiError(403, 'ACCOUNT_DISABLED', 'This account has been disabled.');
    }

    const accessToken = signAccessToken(user);
    return ok(res, { user: sanitizeUser(user), accessToken }, 'Signed in.');
  } catch (err) {
    next(err);
  }
}

export async function me(req, res) {
  return ok(res, { user: sanitizeUser(req.user) });
}

export function githubAuthStart(_req, res, next) {
  try {
    if (!env.githubClientId || !env.githubClientSecret) {
      throw new ApiError(
        501,
        'OAUTH_NOT_CONFIGURED',
        'GitHub OAuth is not configured on this server. Use email login instead.'
      );
    }

    const state = jwt.sign({ nonce: Date.now() }, env.jwtSecret, {
      expiresIn: '10m',
    });

    const params = new URLSearchParams({
      client_id: env.githubClientId,
      redirect_uri: env.githubCallbackUrl,
      scope: 'read:user user:email',
      state,
    });

    return res.redirect(
      `https://github.com/login/oauth/authorize?${params.toString()}`
    );
  } catch (err) {
    next(err);
  }
}

export async function githubAuthCallback(req, res, next) {
  try {
    const { code, state } = req.query;
    if (!code || !state) {
      throw new ApiError(400, 'OAUTH_INVALID_CALLBACK', 'Missing code or state.');
    }

    try {
      jwt.verify(String(state), env.jwtSecret);
    } catch {
      throw new ApiError(400, 'OAUTH_STATE_INVALID', 'Invalid or expired OAuth state.');
    }

    const tokenResp = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        client_id: env.githubClientId,
        client_secret: env.githubClientSecret,
        code: String(code),
        redirect_uri: env.githubCallbackUrl,
      }),
    });

    const tokenJson = await tokenResp.json();
    if (!tokenJson.access_token) {
      throw new ApiError(401, 'OAUTH_TOKEN_FAILED', 'Failed to exchange GitHub OAuth code.');
    }

    const ghUserResp = await fetch('https://api.github.com/user', {
      headers: {
        Authorization: `Bearer ${tokenJson.access_token}`,
        Accept: 'application/vnd.github+json',
      },
    });
    const ghUser = await ghUserResp.json();

    let email = ghUser.email;
    if (!email) {
      const emailsResp = await fetch('https://api.github.com/user/emails', {
        headers: {
          Authorization: `Bearer ${tokenJson.access_token}`,
          Accept: 'application/vnd.github+json',
        },
      });
      const emails = await emailsResp.json();
      const primary = Array.isArray(emails)
        ? emails.find((e) => e.primary) || emails[0]
        : null;
      email =
        primary?.email ||
        `${String(ghUser.login || 'github').toLowerCase()}@users.noreply.github.com`;
    }

    const encryptedToken = encryptToken(tokenJson.access_token);
    const githubId = String(ghUser.id);
    const githubUsername = String(ghUser.login).toLowerCase();

    let user = await User.findOne({
      $or: [{ githubId }, { email: email.toLowerCase() }],
    });

    if (user) {
      user.githubId = githubId;
      user.githubUsername = githubUsername;
      user.githubToken = encryptedToken;
      user.name = user.name || ghUser.name || ghUser.login;
      await user.save();
    } else {
      user = await User.create({
        name: ghUser.name || ghUser.login,
        email: email.toLowerCase(),
        githubId,
        githubUsername,
        githubToken: encryptedToken,
        role: 'CREATOR',
        isActive: true,
      });
    }

    if (!user.isActive) {
      throw new ApiError(403, 'ACCOUNT_DISABLED', 'This account has been disabled.');
    }

    const accessToken = signAccessToken(user);
    const redirectUrl = new URL('/login', env.clientUrl);
    redirectUrl.searchParams.set('token', accessToken);
    redirectUrl.searchParams.set('githubUsername', githubUsername);
    return res.redirect(redirectUrl.toString());
  } catch (err) {
    next(err);
  }
}
