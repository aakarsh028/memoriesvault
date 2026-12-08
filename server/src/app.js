import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import { isTursoConfigured, queryAll, queryOne, runQuery } from './db.js';
import {
  getGoogleClientId,
  requireAuth,
  serializeUser,
  signAuthToken,
  verifyGoogleIdToken,
} from './auth.js';
import { sanitizeLinkPayload } from './driveUtils.js';

const app = express();

const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin) || origin.startsWith('http://localhost:')) {
        return callback(null, true);
      }
      return callback(null, true);
    },
  })
);
app.use(express.json({ limit: '1mb' }));

function formatLinkRow(row) {
  return {
    id: Number(row.id),
    title: row.title,
    url: row.url,
    driveType: row.drive_type,
    driveId: row.drive_id,
    eventDate: row.event_date,
    category: row.category,
    notes: row.notes || '',
    isPinned: Boolean(Number(row.is_pinned)),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function mergeGuestLinks(userId, guestLinks) {
  if (!Array.isArray(guestLinks) || guestLinks.length === 0) {
    return 0;
  }

  const existingRows = await queryAll(
    'SELECT url FROM drive_links WHERE user_id = ?',
    [Number(userId)]
  );
  const existingUrls = new Set(existingRows.map((r) => String(r.url).toLowerCase()));

  let syncedCount = 0;
  for (const item of guestLinks.slice(0, 100)) {
    const parsed = sanitizeLinkPayload(item);
    if (!parsed.valid) continue;

    const normalizedKey = parsed.data.url.toLowerCase();
    if (existingUrls.has(normalizedKey)) continue;

    await runQuery(
      `INSERT INTO drive_links (user_id, title, url, drive_type, drive_id, event_date, category, notes, is_pinned)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        Number(userId),
        parsed.data.title,
        parsed.data.url,
        parsed.data.driveType,
        parsed.data.driveId,
        parsed.data.eventDate,
        parsed.data.category,
        parsed.data.notes,
        parsed.data.isPinned,
      ]
    );
    existingUrls.add(normalizedKey);
    syncedCount += 1;
  }

  return syncedCount;
}

async function getUserLinks(userId) {
  const rows = await queryAll(
    `SELECT * FROM drive_links
     WHERE user_id = ?
     ORDER BY is_pinned DESC, updated_at DESC, id DESC`,
    [Number(userId)]
  );
  return rows.map(formatLinkRow);
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'drive-vault-api',
    storage: isTursoConfigured() ? 'turso' : 'local-sqlite',
  });
});

app.get('/api/auth/config', (_req, res) => {
  const googleClientId = getGoogleClientId();
  res.json({
    googleEnabled: Boolean(googleClientId),
    googleClientId,
  });
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    const existing = await queryOne('SELECT id FROM users WHERE email = ?', [email]);
    if (existing) {
      return res.status(409).json({
        error: 'An account with this email already exists. Try logging in.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const displayName = (name || email.split('@')[0]).slice(0, 60);

    const result = await runQuery(
      'INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)',
      [email, displayName, passwordHash]
    );

    const user = await queryOne(
      'SELECT id, email, name, password_hash, google_id, avatar_url, created_at FROM users WHERE id = ?',
      [result.lastInsertRowid]
    );

    const syncedCount = await mergeGuestLinks(user.id, req.body?.guestLinks);
    const token = signAuthToken(user);

    return res.status(201).json({
      token,
      user: serializeUser(user),
      syncedCount,
      links: await getUserLinks(user.id),
    });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(err.status || 500).json({
      error: err.status ? err.message : 'Could not create account. Please try again.',
    });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await queryOne(
      'SELECT id, email, name, password_hash, google_id, avatar_url, created_at FROM users WHERE email = ?',
      [email]
    );

    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (!user.password_hash) {
      return res.status(400).json({
        error: 'This account uses Google Sign-In. Please click "Continue with Google".',
      });
    }

    const passwordMatches = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatches) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const syncedCount = await mergeGuestLinks(user.id, req.body?.guestLinks);
    const token = signAuthToken(user);

    return res.json({
      token,
      user: serializeUser(user),
      syncedCount,
      links: await getUserLinks(user.id),
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(err.status || 500).json({
      error: err.status ? err.message : 'Could not log in. Please try again.',
    });
  }
});

app.post('/api/auth/google', async (req, res) => {
  try {
    const credential = typeof req.body?.credential === 'string' ? req.body.credential : '';
    if (!credential) {
      return res.status(400).json({ error: 'Missing Google sign-in token.' });
    }

    const googleUser = await verifyGoogleIdToken(credential);

    let user = await queryOne(
      'SELECT id, email, name, password_hash, google_id, avatar_url, created_at FROM users WHERE google_id = ? OR email = ?',
      [googleUser.googleId, googleUser.email]
    );

    if (!user) {
      const result = await runQuery(
        'INSERT INTO users (email, name, google_id, avatar_url) VALUES (?, ?, ?, ?)',
        [googleUser.email, googleUser.name, googleUser.googleId, googleUser.avatarUrl]
      );
      user = await queryOne(
        'SELECT id, email, name, password_hash, google_id, avatar_url, created_at FROM users WHERE id = ?',
        [result.lastInsertRowid]
      );
    } else if (!user.google_id || user.avatar_url !== googleUser.avatarUrl) {
      await runQuery(
        'UPDATE users SET google_id = COALESCE(google_id, ?), avatar_url = COALESCE(?, avatar_url) WHERE id = ?',
        [googleUser.googleId, googleUser.avatarUrl, Number(user.id)]
      );
      user = await queryOne(
        'SELECT id, email, name, password_hash, google_id, avatar_url, created_at FROM users WHERE id = ?',
        [Number(user.id)]
      );
    }

    const syncedCount = await mergeGuestLinks(user.id, req.body?.guestLinks);
    const token = signAuthToken(user);

    return res.json({
      token,
      user: serializeUser(user),
      syncedCount,
      links: await getUserLinks(user.id),
    });
  } catch (err) {
    const status = err.status || 401;
    return res.status(status).json({ error: err.message || 'Google authentication failed.' });
  }
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: serializeUser(req.user) });
});

app.get('/api/links', requireAuth, async (req, res) => {
  try {
    return res.json({ links: await getUserLinks(req.user.id) });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not load links.' });
  }
});

app.post('/api/links', requireAuth, async (req, res) => {
  const parsed = sanitizeLinkPayload(req.body);
  if (!parsed.valid) {
    return res.status(400).json({ error: parsed.error });
  }

  try {
    const { title, url, driveType, driveId, eventDate, category, notes, isPinned } = parsed.data;
    const result = await runQuery(
      `INSERT INTO drive_links (user_id, title, url, drive_type, drive_id, event_date, category, notes, is_pinned)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [Number(req.user.id), title, url, driveType, driveId, eventDate, category, notes, isPinned]
    );

    const created = await queryOne('SELECT * FROM drive_links WHERE id = ?', [
      result.lastInsertRowid,
    ]);
    return res.status(201).json({ link: formatLinkRow(created) });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not save link.' });
  }
});

app.post('/api/links/sync', requireAuth, async (req, res) => {
  try {
    const syncedCount = await mergeGuestLinks(req.user.id, req.body?.links);
    return res.json({
      syncedCount,
      links: await getUserLinks(req.user.id),
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not sync links.' });
  }
});

app.patch('/api/links/:id', requireAuth, async (req, res) => {
  try {
    const linkId = Number(req.params.id);
    const existing = await queryOne(
      'SELECT * FROM drive_links WHERE id = ? AND user_id = ?',
      [linkId, Number(req.user.id)]
    );

    if (!existing) {
      return res.status(404).json({ error: 'Link not found.' });
    }

    const mergedPayload = {
      title: req.body?.title !== undefined ? req.body.title : existing.title,
      url: req.body?.url !== undefined ? req.body.url : existing.url,
      category: req.body?.category !== undefined ? req.body.category : existing.category,
      eventDate: req.body?.eventDate !== undefined ? req.body.eventDate : existing.event_date,
      notes: req.body?.notes !== undefined ? req.body.notes : existing.notes,
      isPinned: req.body?.isPinned !== undefined ? req.body.isPinned : Boolean(Number(existing.is_pinned)),
    };

    const parsed = sanitizeLinkPayload(mergedPayload);
    if (!parsed.valid) {
      return res.status(400).json({ error: parsed.error });
    }

    const { title, url, driveType, driveId, eventDate, category, notes, isPinned } = parsed.data;
    await runQuery(
      `UPDATE drive_links
       SET title = ?, url = ?, drive_type = ?, drive_id = ?, event_date = ?, category = ?, notes = ?, is_pinned = ?, updated_at = datetime('now')
       WHERE id = ? AND user_id = ?`,
      [title, url, driveType, driveId, eventDate, category, notes, isPinned, linkId, Number(req.user.id)]
    );

    const updated = await queryOne('SELECT * FROM drive_links WHERE id = ?', [linkId]);
    return res.json({ link: formatLinkRow(updated) });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not update link.' });
  }
});

app.delete('/api/links/:id', requireAuth, async (req, res) => {
  try {
    const linkId = Number(req.params.id);
    const result = await runQuery(
      'DELETE FROM drive_links WHERE id = ? AND user_id = ?',
      [linkId, Number(req.user.id)]
    );

    if (result.rowsAffected === 0) {
      return res.status(404).json({ error: 'Link not found.' });
    }

    return res.json({ deleted: true, id: linkId });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not delete link.' });
  }
});

export default app;
