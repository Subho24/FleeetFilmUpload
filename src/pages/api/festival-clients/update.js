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

function shapeClient(row) {
  return {
    id: row.id,
    festival_id: row.festival_id,
    email: row.email,
    contact_person: row.contact_person,
    production_name: row.production_name,
    number_of_films: row.number_of_films,
    last_date: formatDate(row.last_date),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export default async function handler(req, res) {
  if (req.method !== 'PUT') {
    res.setHeader('Allow', ['PUT']);
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  const {
    id,
    festival_id,
    email,
    contact_person,
    production_name,
    number_of_films,
    last_date,
  } = req.body ?? {};

  if (!id || !festival_id) {
    return res.status(400).json({
      success: false,
      error: 'Missing required fields: id and festival_id.',
    });
  }

  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return res.status(400).json({ success: false, error: 'id must be a positive integer.' });
  }

  const numericFestivalId = Number(festival_id);
  if (!Number.isInteger(numericFestivalId) || numericFestivalId <= 0) {
    return res
      .status(400)
      .json({ success: false, error: 'festival_id must be a positive integer.' });
  }

  const updates = [];
  const params = [];

  const addUpdate = (clause, value) => {
    updates.push(clause);
    params.push(value);
  };

  if (email !== undefined) addUpdate('email = ?', email);
  if (contact_person !== undefined) addUpdate('contact_person = ?', contact_person);
  if (production_name !== undefined) addUpdate('production_name = ?', production_name);

  if (number_of_films !== undefined) {
    const numericFilms = Number(number_of_films);
    if (!Number.isInteger(numericFilms) || numericFilms < 0) {
      return res.status(400).json({
        success: false,
        error: 'number_of_films must be a non-negative integer when provided.',
      });
    }
    addUpdate('number_of_films = ?', numericFilms);
  }

  if (last_date !== undefined) {
    if (!last_date) {
      addUpdate('last_date = ?', null);
    } else {
      const normalizedLastDate = normalizeDate(last_date);
      if (!normalizedLastDate) {
        return res.status(400).json({
          success: false,
          error: 'last_date must be a valid date value (YYYY-MM-DD).',
        });
      }
      addUpdate('last_date = ?', normalizedLastDate);
    }
  }

  if (updates.length === 0) {
    return res.status(400).json({
      success: false,
      error:
        'Provide at least one field to update (email, contact_person, production_name, number_of_films, or last_date).',
    });
  }

  updates.push('updated_at = NOW()');

  const db = await createConnectionAsync();

  try {
    await connectAsync(db);

    const updateSql = `UPDATE festival_clients SET ${updates.join(', ')} WHERE id = ? AND festival_id = ?`;
    await queryAsync(db, updateSql, [...params, numericId, numericFestivalId]);

    const selectSql = `
      SELECT id, festival_id, email, contact_person, production_name, number_of_films, last_date, created_at, updated_at
      FROM festival_clients
      WHERE id = ? AND festival_id = ?
    `;

    const [client] = await queryAsync(db, selectSql, [numericId, numericFestivalId]);
    await disconnectAsync(db);

    if (!client) {
      return res.status(404).json({ success: false, error: 'Festival client not found.' });
    }

    return res.status(200).json({
      success: true,
      client: shapeClient(client),
    });
  } catch (error) {
    console.error('Failed to update festival client:', error);
    try {
      await disconnectAsync(db);
    } catch {}
    return res.status(500).json({
      success: false,
      error: 'Failed to update festival client. Check server logs for details.',
    });
  }
}
