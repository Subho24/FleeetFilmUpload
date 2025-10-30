import { createConnectionAsync, connectAsync, disconnectAsync, queryAsync } from '../../../lib/db';

const HISTORY_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS festival_film_data_uploads (
    id INT AUTO_INCREMENT PRIMARY KEY,
    festival_id INT UNSIGNED NOT NULL,
    uploader_id INT UNSIGNED NULL,
    uploader_email VARCHAR(255) NULL,
    file_name VARCHAR(255) NULL,
    row_count INT NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_festival_created (festival_id, created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
`;

function toIsoDateTime(value) {
  if (!value) return null;
  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed.toISOString();
}

function shapeHistoryRow(row) {
  return {
    id: row.id,
    festival_id: row.festival_id,
    uploader_id: row.uploader_id ?? null,
    uploader_email: row.uploader_email ?? null,
    file_name: row.file_name ?? null,
    row_count: row.row_count ?? 0,
    created_at: toIsoDateTime(row.created_at),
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

  const rawLimit = req.query?.limit;
  const limitValue = Array.isArray(rawLimit) ? rawLimit[0] : rawLimit;
  const parsedLimit = Number(limitValue);
  const effectiveLimit = Number.isFinite(parsedLimit) ? parsedLimit : 25;
  const safeLimit = Math.min(Math.max(Number.parseInt(effectiveLimit, 10) || 25, 1), 200);

  const db = await createConnectionAsync();

  try {
    await connectAsync(db);
    await queryAsync(db, HISTORY_TABLE_SQL);

    const selectSql = `
      SELECT id, festival_id, uploader_id, uploader_email, file_name, row_count, created_at
      FROM festival_film_data_uploads
      WHERE festival_id = ?
      ORDER BY created_at DESC
      LIMIT ?
    `;

    const historyRows = await queryAsync(db, selectSql, [numericFestivalId, safeLimit]);
    await disconnectAsync(db);

    return res.status(200).json({
      success: true,
      history: Array.isArray(historyRows) ? historyRows.map(shapeHistoryRow) : [],
    });
  } catch (error) {
    console.error('Failed to fetch festival client upload history:', error);
    try {
      await disconnectAsync(db);
    } catch {}
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch upload history. Check server logs for details.',
    });
  }
}
