import { createConnectionAsync, connectAsync, disconnectAsync, queryAsync } from '../../../lib/db';

function formatDate(value) {
  if (value instanceof Date) {
    return value.toISOString().split('T')[0];
  }
  return value ?? null;
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  const rawId = req.query?.id;
  const festivalId = Array.isArray(rawId) ? rawId[0] : rawId;

  if (!festivalId) {
    return res.status(400).json({ success: false, error: 'Missing required query parameter: id.' });
  }

  const numericId = Number(festivalId);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return res.status(400).json({ success: false, error: 'Festival id must be a positive integer.' });
  }

  const db = await createConnectionAsync();

  try {
    await connectAsync(db);

    const selectSql = `
      SELECT id, name, start_date, end_date, client_instructions, user_instructions, logo
      FROM festivals
      WHERE id = ?
    `;

    const [festival] = await queryAsync(db, selectSql, [numericId]);
    await disconnectAsync(db);

    if (!festival) {
      return res.status(404).json({ success: false, error: 'Festival not found.' });
    }

    return res.status(200).json({
      success: true,
      festival: {
        id: festival.id,
        name: festival.name ?? null,
        start_date: formatDate(festival.start_date),
        end_date: formatDate(festival.end_date),
        client_instructions: festival.client_instructions ?? null,
        user_instructions: festival.user_instructions ?? null,
        logo: festival.logo ? festival.logo.toString('base64') : null,
      },
    });
  } catch (error) {
    console.error('Failed to fetch festival:', error);
    try {
      await disconnectAsync(db);
    } catch {}
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch festival. Check server logs for details.',
    });
  }
}
