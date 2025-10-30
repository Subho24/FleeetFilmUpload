import { createConnectionAsync, connectAsync, disconnectAsync, queryAsync } from '../../../lib/db';

const HISTORY_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS festival_client_uploads (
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
const MAX_FILENAME_LENGTH = 255;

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

function toIsoDateTime(value) {
  if (!value) return null;
  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed.toISOString();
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
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  const {
    festival_id: rawFestivalId,
    rows,
    uploader_id: rawUploaderId,
    uploader_email: rawUploaderEmail,
    file_name: rawFileName,
  } = req.body ?? {};

  const numericFestivalId = Number(rawFestivalId);
  if (!Number.isInteger(numericFestivalId) || numericFestivalId <= 0) {
    return res.status(400).json({
      success: false,
      error: 'festival_id must be provided as a positive integer.',
    });
  }

  if (!Array.isArray(rows) || rows.length === 0) {
    return res.status(400).json({
      success: false,
      error: 'rows must be a non-empty array of client records.',
    });
  }

  const sanitizedRows = [];
  const uploaderId = rawUploaderId === undefined || rawUploaderId === null ? null : Number(rawUploaderId);
  const hasValidUploaderId = Number.isInteger(uploaderId) && uploaderId > 0;
  const uploaderEmail =
    typeof rawUploaderEmail === 'string' && rawUploaderEmail.trim().length
      ? rawUploaderEmail.trim()
      : null;
  const fileName =
    typeof rawFileName === 'string' && rawFileName.trim().length
      ? rawFileName.trim().slice(0, MAX_FILENAME_LENGTH)
      : null;

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index] ?? {};

    const email = typeof row.email === 'string' ? row.email.trim() : '';
    const contactPerson = typeof row.contact_person === 'string' ? row.contact_person.trim() : '';
    const productionName = typeof row.production_name === 'string' ? row.production_name.trim() : '';
    const numberOfFilms =
      row.number_of_films === undefined || row.number_of_films === null || row.number_of_films === ''
        ? 0
        : Number(row.number_of_films);
    const normalizedLastDate = normalizeDate(row.last_date);

    if (!email || !contactPerson || !productionName || !normalizedLastDate) {
      return res.status(400).json({
        success: false,
        error: `Row ${index + 1} is missing required information. Each row must include email, contact_person, production_name, and a valid last_date.`,
      });
    }

    if (!Number.isInteger(numberOfFilms) || numberOfFilms < 0) {
      return res.status(400).json({
        success: false,
        error: `Row ${index + 1} has an invalid number_of_films value. Must be a non-negative integer.`,
      });
    }

    sanitizedRows.push({
      email,
      contact_person: contactPerson,
      production_name: productionName,
      number_of_films: numberOfFilms,
      last_date: normalizedLastDate,
    });
  }

  const db = await createConnectionAsync();

  try {
    await connectAsync(db);
    await queryAsync(db, HISTORY_TABLE_SQL);
    await queryAsync(db, 'START TRANSACTION');

    const deleteResult = await queryAsync(db, 'DELETE FROM festival_clients WHERE festival_id = ?', [
      numericFestivalId,
    ]);

    const insertedClients = [];

    for (const row of sanitizedRows) {
      const insertSql = `
        INSERT INTO festival_clients
          (festival_id, email, contact_person, production_name, number_of_films, last_date, created_at, updated_at)
        VALUES
          (?, ?, ?, ?, ?, ?, NOW(), NOW())
      `;

      const insertParams = [
        numericFestivalId,
        row.email,
        row.contact_person,
        row.production_name,
        row.number_of_films,
        row.last_date,
      ];

      const insertResult = await queryAsync(db, insertSql, insertParams);
      const selectSql = `
        SELECT id, festival_id, email, contact_person, production_name, number_of_films, last_date, created_at, updated_at
        FROM festival_clients
        WHERE id = ? AND festival_id = ?
      `;

      const [client] = await queryAsync(db, selectSql, [insertResult.insertId, numericFestivalId]);

      if (client) {
        insertedClients.push(shapeClient(client));
      }
    }

    let historyEntry = null;
    const historyInsertSql = `
      INSERT INTO festival_client_uploads
        (festival_id, uploader_id, uploader_email, file_name, row_count, created_at)
      VALUES (?, ?, ?, ?, ?, NOW())
    `;
    const historyParams = [
      numericFestivalId,
      hasValidUploaderId ? uploaderId : null,
      uploaderEmail,
      fileName,
      sanitizedRows.length,
    ];

    const historyInsertResult = await queryAsync(db, historyInsertSql, historyParams);
    if (historyInsertResult?.insertId) {
      const [historyRow] = await queryAsync(
        db,
        `
          SELECT id, festival_id, uploader_id, uploader_email, file_name, row_count, created_at
          FROM festival_client_uploads
          WHERE id = ?
        `,
        [historyInsertResult.insertId]
      );
      if (historyRow) {
        historyEntry = shapeHistoryRow(historyRow);
      }
    }

    await queryAsync(db, 'COMMIT');

    return res.status(201).json({
      success: true,
      count: insertedClients.length,
      clients: insertedClients,
      replaced: deleteResult?.affectedRows ?? 0,
      history_entry: historyEntry,
    });
  } catch (error) {
    console.error('Failed to bulk insert festival clients:', error);
    try {
      await queryAsync(db, 'ROLLBACK');
    } catch {}
    return res.status(500).json({
      success: false,
      error: 'Failed to import festival clients. Check server logs for details.',
    });
  } finally {
    try {
      await disconnectAsync(db);
    } catch {}
  }
}
