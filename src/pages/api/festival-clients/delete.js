import { createConnectionAsync, connectAsync, disconnectAsync, queryAsync } from '../../../lib/db';

export default async function handler(req, res) {
  if (req.method !== 'DELETE') {
    res.setHeader('Allow', ['DELETE']);
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  const rawId = req.query?.id ?? req.body?.id;
  const idValue = Array.isArray(rawId) ? rawId[0] : rawId;

  const rawFestivalId = req.query?.festival_id ?? req.body?.festival_id;
  const festivalValue = Array.isArray(rawFestivalId) ? rawFestivalId[0] : rawFestivalId;

  if (!idValue || !festivalValue) {
    return res.status(400).json({
      success: false,
      error: 'Missing required parameters: id and festival_id.',
    });
  }

  const numericId = Number(idValue);
  const numericFestivalId = Number(festivalValue);

  if (!Number.isInteger(numericId) || numericId <= 0) {
    return res.status(400).json({ success: false, error: 'id must be a positive integer.' });
  }

  if (!Number.isInteger(numericFestivalId) || numericFestivalId <= 0) {
    return res
      .status(400)
      .json({ success: false, error: 'festival_id must be a positive integer.' });
  }

  const db = await createConnectionAsync();

  try {
    await connectAsync(db);

    const deleteSql = `DELETE FROM festival_clients WHERE id = ? AND festival_id = ?`;
    const result = await queryAsync(db, deleteSql, [numericId, numericFestivalId]);

    await disconnectAsync(db);

    if (!result.affectedRows) {
      return res.status(404).json({ success: false, error: 'Festival client not found.' });
    }

    return res.status(200).json({ success: true, deleted: true });
  } catch (error) {
    console.error('Failed to delete festival client:', error);
    try {
      await disconnectAsync(db);
    } catch {}
    return res.status(500).json({
      success: false,
      error: 'Failed to delete festival client. Check server logs for details.',
    });
  }
}
