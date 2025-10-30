import { createConnectionAsync, connectAsync, disconnectAsync, queryAsync } from '../../../lib/db';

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

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  const {
    festival_id,
    film_id,
    contact_email,
    contact_name,
    film_title_display,
    film_title_original,
    festival_section,
  } = req.body ?? {};

  if (
    !festival_id ||
    !film_id ||
    !contact_email ||
    !contact_name ||
    !film_title_display ||
    !film_title_original ||
    !festival_section
  ) {
    return res.status(400).json({
      success: false,
      error:
        'Missing required fields: festival_id, film_id, contact_email, contact_name, film_title_display, film_title_original, or festival_section.',
    });
  }

  const numericFestivalId = Number(festival_id);
  if (!Number.isInteger(numericFestivalId) || numericFestivalId <= 0) {
    return res.status(400).json({ success: false, error: 'festival_id must be a positive integer.' });
  }

  const filmId = normalizeString(film_id).slice(0, MAX_FILM_ID_LENGTH);
  const contactEmail = normalizeString(contact_email);
  const contactName = normalizeString(contact_name);
  const filmTitleDisplay = normalizeString(film_title_display);
  const filmTitleOriginal = normalizeString(film_title_original);
  const festivalSection = normalizeString(festival_section);

  if (!filmId || !contactEmail || !contactName || !filmTitleDisplay || !filmTitleOriginal || !festivalSection) {
    return res.status(400).json({
      success: false,
      error:
        'film_id, contact_email, contact_name, film_title_display, film_title_original, and festival_section must be non-empty strings.',
    });
  }

  const db = await createConnectionAsync();

  try {
    await connectAsync(db);

    const insertSql = `
      INSERT INTO festival_films
        (festival_id, film_id, contact_email, contact_name, film_title_display, film_title_original, festival_section, created_at, updated_at)
      VALUES
        (?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
    `;

    const insertParams = [
      numericFestivalId,
      filmId,
      contactEmail,
      contactName,
      filmTitleDisplay,
      filmTitleOriginal,
      festivalSection,
    ];

    const insertResult = await queryAsync(db, insertSql, insertParams);
    const newId = insertResult.insertId;

    const selectSql = `
      SELECT id, festival_id, film_id, contact_email, contact_name, film_title_display, film_title_original, festival_section, created_at, updated_at
      FROM festival_films
      WHERE id = ? AND festival_id = ?
    `;

    const [film] = await queryAsync(db, selectSql, [newId, numericFestivalId]);

    await disconnectAsync(db);

    return res.status(201).json({
      success: true,
      client: film ? shapeFilm(film) : null,
    });
  } catch (error) {
    console.error('Failed to create festival film:', error);
    try {
      await disconnectAsync(db);
    } catch {}
    return res.status(500).json({
      success: false,
      error: 'Failed to create festival film. Check server logs for details.',
    });
  }
}
