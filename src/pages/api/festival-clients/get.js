import { createConnectionAsync, connectAsync, disconnectAsync, queryAsync } from '../../../lib/db';

function toIsoDateTime(value) {
  if (!value) return null;
  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed.toISOString();
}

function shapeFilm(row) {
  return {
    id: row.id,
    festival_id: row.festival_id,
    film_id: row.film_id,
    contact_email: row.contact_email,
    contact_name: row.contact_name,
    film_title_display: row.film_title_display,
    film_title_original: row.film_title_original,
    festival_section: row.festival_section,
    created_at: toIsoDateTime(row.created_at),
    updated_at: toIsoDateTime(row.updated_at),
  };
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  const rawFestivalId = req.query?.festival_id;
  const festivalId = Array.isArray(rawFestivalId) ? rawFestivalId[0] : rawFestivalId;

  if (!festivalId) {
    return res.status(400).json({
      success: false,
      error: 'Missing required query parameter: festival_id.',
    });
  }

  const numericFestivalId = Number(festivalId);
  if (!Number.isInteger(numericFestivalId) || numericFestivalId <= 0) {
    return res.status(400).json({
      success: false,
      error: 'festival_id must be a positive integer.',
    });
  }

  const rawClientId = req.query?.id;
  const clientId = Array.isArray(rawClientId) ? rawClientId[0] : rawClientId;
  let numericClientId;

  if (clientId !== undefined) {
    numericClientId = Number(clientId);
    if (!Number.isInteger(numericClientId) || numericClientId <= 0) {
      return res.status(400).json({
        success: false,
        error: 'id must be a positive integer when provided.',
      });
    }
  }

  const db = await createConnectionAsync();

  try {
    await connectAsync(db);

    if (numericClientId) {
      const selectSql = `
        SELECT id, festival_id, film_id, contact_email, contact_name, film_title_display, film_title_original, festival_section, created_at, updated_at
        FROM festival_films
        WHERE id = ? AND festival_id = ?
      `;

      const [client] = await queryAsync(db, selectSql, [numericClientId, numericFestivalId]);
      await disconnectAsync(db);

      if (!client) {
        return res.status(404).json({ success: false, error: 'Festival film not found.' });
      }

      return res.status(200).json({ success: true, client: shapeFilm(client) });
    }

    const selectSql = `
      SELECT id, festival_id, film_id, contact_email, contact_name, film_title_display, film_title_original, festival_section, created_at, updated_at
      FROM festival_films
      WHERE festival_id = ?
      ORDER BY created_at DESC
    `;

    const clients = await queryAsync(db, selectSql, [numericFestivalId]);
    await disconnectAsync(db);

    return res.status(200).json({
      success: true,
      clients: clients.map(shapeFilm),
    });
  } catch (error) {
    console.error('Failed to fetch festival films:', error);
    try {
      await disconnectAsync(db);
    } catch {}
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch festival films. Check server logs for details.',
    });
  }
}
