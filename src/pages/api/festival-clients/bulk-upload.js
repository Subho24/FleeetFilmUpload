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
const MAX_FILENAME_LENGTH = 255;
const MAX_FILM_ID_LENGTH = 100;

function normalizeString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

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
      error: 'rows must be a non-empty array of film records.',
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

    const filmId = normalizeString(row.film_id).slice(0, MAX_FILM_ID_LENGTH);
    const contactEmail = normalizeString(row.contact_email);
    const contactName = normalizeString(row.contact_name);
    const filmTitleDisplay = normalizeString(row.film_title_display);
    const filmTitleOriginal = normalizeString(row.film_title_original);
    const festivalSection = normalizeString(row.festival_section);

    if (
      !filmId ||
      !contactEmail ||
      !contactName ||
      !filmTitleDisplay ||
      !filmTitleOriginal ||
      !festivalSection
    ) {
      return res.status(400).json({
        success: false,
        error: `Row ${
          index + 1
        } is missing required information. Each row must include film_id, contact_email, contact_name, film_title_display, film_title_original, and festival_section.`,
      });
    }

    sanitizedRows.push({
      film_id: filmId,
      contact_email: contactEmail,
      contact_name: contactName,
      film_title_display: filmTitleDisplay,
      film_title_original: filmTitleOriginal,
      festival_section: festivalSection,
    });
  }

  const db = await createConnectionAsync();

  try {
    await connectAsync(db);
    await queryAsync(db, HISTORY_TABLE_SQL);
    await queryAsync(db, 'START TRANSACTION');

    const deleteResult = await queryAsync(db, 'DELETE FROM festival_films WHERE festival_id = ?', [
      numericFestivalId,
    ]);

    const insertedFilms = [];

    for (const row of sanitizedRows) {
      const insertSql = `
        INSERT INTO festival_films
          (festival_id, film_id, contact_email, contact_name, film_title_display, film_title_original, festival_section, created_at, updated_at)
        VALUES
          (?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
      `;

      const insertParams = [
        numericFestivalId,
        row.film_id,
        row.contact_email,
        row.contact_name,
        row.film_title_display,
        row.film_title_original,
        row.festival_section,
      ];

      const insertResult = await queryAsync(db, insertSql, insertParams);
      const selectSql = `
        SELECT id, festival_id, film_id, contact_email, contact_name, film_title_display, film_title_original, festival_section, created_at, updated_at
        FROM festival_films
        WHERE id = ? AND festival_id = ?
      `;

      const [client] = await queryAsync(db, selectSql, [insertResult.insertId, numericFestivalId]);

      if (client) {
        insertedFilms.push(shapeFilm(client));
      }
    }

    let historyEntry = null;
    const historyInsertSql = `
      INSERT INTO festival_film_data_uploads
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
          FROM festival_film_data_uploads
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
      count: insertedFilms.length,
      clients: insertedFilms,
      replaced: deleteResult?.affectedRows ?? 0,
      history_entry: historyEntry,
    });
  } catch (error) {
    console.error('Failed to bulk insert festival films:', error);
    try {
      await queryAsync(db, 'ROLLBACK');
    } catch {}
    return res.status(500).json({
      success: false,
      error: 'Failed to import festival films. Check server logs for details.',
    });
  } finally {
    try {
      await disconnectAsync(db);
    } catch {}
  }
}
