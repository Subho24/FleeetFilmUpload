import { createConnectionAsync, connectAsync, disconnectAsync, queryAsync } from '../../../lib/db';

export default async function handler(req, res) {
  if (req.method !== 'DELETE') {
    res.setHeader('Allow', ['DELETE']);
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  const rawId = req.query?.id ?? req.body?.id;
  const festivalId = Array.isArray(rawId) ? rawId[0] : rawId;

  if (!festivalId) {
    return res.status(400).json({ success: false, error: 'Missing required festival id.' });
  }

  const numericId = Number(festivalId);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return res.status(400).json({ success: false, error: 'Festival id must be a positive integer.' });
  }

  const db = await createConnectionAsync();

  try {
    await connectAsync(db);

    const deleteSql = `DELETE FROM festivals WHERE id = ?`;
    const result = await queryAsync(db, deleteSql, [numericId]);

    await disconnectAsync(db);

    if (!result.affectedRows) {
      return res.status(404).json({ success: false, error: 'Festival not found.' });
    }

    return res.status(200).json({ success: true, deleted: true });
  } catch (error) {
    console.error('Failed to delete festival:', error);
    try {
      await disconnectAsync(db);
    } catch {}
    return res.status(500).json({
      success: false,
      error: 'Failed to delete festival. Check server logs for details.',
    });
  }
}
