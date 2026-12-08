import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { dataDir, queryOne } from './db.js';

function resolveJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16) {
    return process.env.JWT_SECRET.trim();
  }

  const candidateFiles = [
    path.join(dataDir, '.jwt_secret'),
    '/tmp/.drivevault_jwt_secret',
  ];

  for (const secretFile of candidateFiles) {
    try {
      if (fs.existsSync(secretFile)) {
        const saved = fs.readFileSync(secretFile, 'utf8').trim();
        if (saved.length >= 32) {
          return saved;
        }
      }
      fs.mkdirSync(path.dirname(secretFile), { recursive: true });
      const generated = crypto.randomBytes(48).toString('hex');
      fs.writeFileSync(secretFile, generated, { mode: 0o600 });
      return generated;
    } catch {
      // Try next writable location
    }
  }

  return crypto.randomBytes(48).toString('hex');
}

const JWT_SECRET = resolveJwtSecret();

export function getGoogleClientId() {
  return process.env.GOOGLE_CLIENT_ID?.trim() || null;
}

export function signAuthToken(user) {
  return jwt.sign({ sub: Number(user.id), email: user.email }, JWT_SECRET, {
    expiresIn: '30d',
  });
}

export function serializeUser(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    email: row.email,
    name: row.name,
    avatarUrl: row.avatar_url || null,
    hasPassword: Boolean(row.password_hash),
    hasGoogle: Boolean(row.google_id),
    createdAt: row.created_at,
  };
}

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  try {
    const payload = jwt.verify(match[1], JWT_SECRET);
    const user = await queryOne(
      'SELECT id, email, name, password_hash, google_id, avatar_url, created_at FROM users WHERE id = ?',
      [Number(payload.sub)]
    );

    if (!user) {
      return res.status(401).json({ error: 'Account no longer exists.' });
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.status === 500) {
      return res.status(500).json({ error: err.message });
    }
    return res.status(401).json({ error: 'Invalid or expired session. Please log in again.' });
  }
}

export async function verifyGoogleIdToken(credential) {
  const clientId = getGoogleClientId();
  if (!clientId) {
    const err = new Error('Google Sign-In is not configured on the server yet.');
    err.status = 503;
    throw err;
  }

  const client = new OAuth2Client(clientId);
  const ticket = await client.verifyIdToken({
    idToken: credential,
    audience: clientId,
  });
  const payload = ticket.getPayload();

  if (!payload || !payload.email || !payload.sub) {
    const err = new Error('Invalid Google account token.');
    err.status = 401;
    throw err;
  }

  if (payload.email_verified === false) {
    const err = new Error('Please verify your Google email address first.');
    err.status = 401;
    throw err;
  }

  return {
    googleId: payload.sub,
    email: payload.email.toLowerCase(),
    name: payload.name || payload.email.split('@')[0],
    avatarUrl: payload.picture || null,
  };
}
