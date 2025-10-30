import { createConnectionAsync, connectAsync, disconnectAsync, queryAsync } from '../../../lib/db';

function formatDate(value) {
  if (value instanceof Date) {
    return value.toISOString().split('T')[0];
  }
  return value ?? null;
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
        SELECT id, festival_id, email, contact_person, production_name, number_of_films, last_date, created_at, updated_at
        FROM festival_clients
        WHERE id = ? AND festival_id = ?
      `;

      const [client] = await queryAsync(db, selectSql, [numericClientId, numericFestivalId]);
      await disconnectAsync(db);

      if (!client) {
        return res.status(404).json({ success: false, error: 'Festival client not found.' });
      }

      return res.status(200).json({ success: true, client: shapeClient(client) });
    }

    const selectSql = `
      SELECT id, festival_id, email, contact_person, production_name, number_of_films, last_date, created_at, updated_at
      FROM festival_clients
      WHERE festival_id = ?
      ORDER BY created_at DESC
    `;

    const clients = await queryAsync(db, selectSql, [numericFestivalId]);
    await disconnectAsync(db);

    return res.status(200).json({
      success: true,
      clients: clients.map(shapeClient),
    });
  } catch (error) {
    console.error('Failed to fetch festival clients:', error);
    try {
      await disconnectAsync(db);
    } catch {}
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch festival clients. Check server logs for details.',
    });
  }
}
