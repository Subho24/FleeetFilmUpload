import { createConnectionAsync, connectAsync, disconnectAsync, queryAsync } from '../../../lib/db';

function formatDate(value) {
  if (value instanceof Date) {
    return value.toISOString().split('T')[0];
  }
  return value ?? null;
}

function normalizeDate(value) {
  if (!value) return null;
  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed.toISOString().split('T')[0];
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  const {
    festival_id,
    email,
    contact_person,
    production_name,
    number_of_films,
    last_date,
  } = req.body ?? {};

  if (!festival_id || !email || !contact_person || !production_name || !last_date) {
    return res.status(400).json({
      success: false,
      error: 'Missing required fields: festival_id, email, contact_person, production_name, or last_date.',
    });
  }

  const numericFestivalId = Number(festival_id);
  if (!Number.isInteger(numericFestivalId) || numericFestivalId <= 0) {
    return res.status(400).json({ success: false, error: 'festival_id must be a positive integer.' });
  }

  const numericFilms =
    number_of_films === undefined || number_of_films === null ? 0 : Number(number_of_films);
  if (!Number.isInteger(numericFilms) || numericFilms < 0) {
    return res
      .status(400)
      .json({ success: false, error: 'number_of_films must be a non-negative integer.' });
  }

  const normalizedLastDate = normalizeDate(last_date);
  if (!normalizedLastDate) {
    return res
      .status(400)
      .json({ success: false, error: 'last_date must be a valid date value (YYYY-MM-DD).' });
  }

  const db = await createConnectionAsync();

  try {
    await connectAsync(db);

    const insertSql = `
      INSERT INTO festival_clients
        (festival_id, email, contact_person, production_name, number_of_films, last_date, created_at, updated_at)
      VALUES
        (?, ?, ?, ?, ?, ?, NOW(), NOW())
    `;

    const insertParams = [
      numericFestivalId,
      email,
      contact_person,
      production_name,
      numericFilms,
      normalizedLastDate,
    ];

    const insertResult = await queryAsync(db, insertSql, insertParams);
    const newId = insertResult.insertId;

    const selectSql = `
      SELECT id, festival_id, email, contact_person, production_name, number_of_films, last_date, created_at, updated_at
      FROM festival_clients
      WHERE id = ? AND festival_id = ?
    `;

    const [client] = await queryAsync(db, selectSql, [newId, numericFestivalId]);

    await disconnectAsync(db);

    return res.status(201).json({
      success: true,
      client: client
        ? {
            id: client.id,
            festival_id: client.festival_id,
            email: client.email,
            contact_person: client.contact_person,
            production_name: client.production_name,
            number_of_films: client.number_of_films,
            last_date: formatDate(client.last_date),
            created_at: client.created_at,
            updated_at: client.updated_at,
          }
        : null,
    });
  } catch (error) {
    console.error('Failed to create festival client:', error);
    try {
      await disconnectAsync(db);
    } catch {}
    return res.status(500).json({
      success: false,
      error: 'Failed to create festival client. Check server logs for details.',
    });
  }
}
