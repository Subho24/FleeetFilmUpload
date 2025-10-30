// pages/api/login.js
import { timingSafeEqual, createHash, createHmac } from 'crypto';
import bcrypt from 'bcryptjs';
import { queryAsync, connectAsync, disconnectAsync, createConnectionAsync } from '../../lib/db';

const BCRYPT_HASH_PREFIX = '$2';
const JWT_EXPIRATION_SECONDS = 60 * 60; // 1 hour
const JWT_HEADER = { alg: 'HS256', typ: 'JWT' };

function safeCompare(a = '', b = '') {
  const A = Buffer.from(a);
  const B = Buffer.from(b);
  if (A.length !== B.length) return false;
  return timingSafeEqual(A, B);
}

function toBase64Url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function signJwt(payload, secret) {
  const headerSegment = toBase64Url(JSON.stringify(JWT_HEADER));
  const payloadSegment = toBase64Url(JSON.stringify(payload));
  const data = `${headerSegment}.${payloadSegment}`;
  const signature = createHmac('sha256', secret)
    .update(data)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  return `${data}.${signature}`;
}

function formatDate(value) {
  if (value instanceof Date) {
    return value.toISOString().split('T')[0];
  }
  return value ?? null;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const { email, password } = req.body ?? {};
  if (!email || !password) {
    return res.status(400).json({ success: false, error: 'Email and password are required.' });
  }

  const db = await createConnectionAsync();
  try {
    await connectAsync(db);

    // parameterized query (avoid SQL injection)
    const rows = await queryAsync(db,
      'SELECT id, email, password_hash, festival_id FROM users WHERE email = ? LIMIT 1',
      [email]
    );

    // depending on your queryAsync implementation, rows might be [rows, fields].
    // The wrapper above returns result only, so adjust if needed.
    const userRow = Array.isArray(rows) && rows.length ? rows[0] : null;

    console.log('userRow (for debug only):', userRow ? { id: userRow.id, email: userRow.email } : null);

    if (!userRow) {
      await disconnectAsync(db);
      return res.status(401).json({ success: false, error: 'Invalid credentials' });
    }

    const stored = userRow.password_hash ?? '';
    let isValid = false;

    if (stored.startsWith(BCRYPT_HASH_PREFIX)) {
      isValid = await bcrypt.compare(password, stored);
    } else if (/^[a-f0-9]{64}$/i.test(stored)) {
      // stored is a 64-char hex string => treat as SHA-256 hex
      const sha = createHash('sha256').update(password, 'utf8').digest('hex');
      isValid = safeCompare(sha, stored);
    } else {
      // last resort: timing-safe compare plaintext (not recommended)
      isValid = safeCompare(password, stored);
    }

    if (!isValid) {
      await disconnectAsync(db);
      return res.status(401).json({ success: false, error: 'Invalid credentials' });
    }

    // festival lookup (parameterized)
    let festival = null;
    if (userRow.festival_id) {
      const festRows = await queryAsync(
        db,
        `SELECT id, name, start_date, end_date, client_instructions, user_instructions, logo
         FROM festivals WHERE id = ? LIMIT 1`,
        [userRow.festival_id]
      );
      const fr = Array.isArray(festRows) && festRows.length ? festRows[0] : null;
      if (fr) {
        festival = {
          id: fr.id,
          name: fr.name ?? null,
          start_date: formatDate(fr.start_date),
          end_date: formatDate(fr.end_date),
          client_instructions: fr.client_instructions ?? null,
          user_instructions: fr.user_instructions ?? null,
          logo: fr.logo ? fr.logo.toString('base64') : null,
        };
      } else {
        festival = { id: userRow.festival_id };
      }
    }

    await disconnectAsync(db);

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      console.error('JWT_SECRET is not configured');
      return res.status(500).json({ success: false, error: 'Server configuration error. Please contact support.' });
    }

    const nowSeconds = Math.floor(Date.now() / 1000);
    const tokenPayload = {
      sub: String(userRow.id),
      email: userRow.email,
      iat: nowSeconds,
      exp: nowSeconds + JWT_EXPIRATION_SECONDS,
    };
    if (userRow.festival_id) {
      tokenPayload.festivalId = userRow.festival_id;
    }

    const token = signJwt(tokenPayload, jwtSecret);

    return res.status(200).json({
      success: true,
      user: { id: userRow.id, email: userRow.email, festivalId: userRow.festival_id ?? null },
      festival,
      token,
    });
  } catch (err) {
    console.error('Login failed', err);
    try { await disconnectAsync(db); } catch (_) {}
    return res.status(500).json({ success: false, error: 'Unable to process login right now.' });
  }
}
