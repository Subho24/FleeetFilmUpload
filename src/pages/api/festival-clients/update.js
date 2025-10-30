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
  if (req.method !== 'PUT') {
    res.setHeader('Allow', ['PUT']);
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  const {
    id,
    festival_id,
    film_id,
    contact_email,
    contact_name,
    film_title_display,
    film_title_original,
    festival_section,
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

  if (film_id !== undefined) {
    const filmId = normalizeString(film_id).slice(0, MAX_FILM_ID_LENGTH);
    if (!filmId) {
      return res.status(400).json({
        success: false,
        error: 'film_id must be a non-empty string when provided.',
      });
    }
    addUpdate('film_id = ?', filmId);
  }

  if (contact_email !== undefined) {
    const contactEmail = normalizeString(contact_email);
    if (!contactEmail) {
      return res.status(400).json({
        success: false,
        error: 'contact_email must be a non-empty string when provided.',
      });
    }
    addUpdate('contact_email = ?', contactEmail);
  }

  if (contact_name !== undefined) {
    const contactName = normalizeString(contact_name);
    if (!contactName) {
      return res.status(400).json({
        success: false,
        error: 'contact_name must be a non-empty string when provided.',
      });
    }
    addUpdate('contact_name = ?', contactName);
  }

  if (film_title_display !== undefined) {
    const filmTitleDisplay = normalizeString(film_title_display);
    if (!filmTitleDisplay) {
      return res.status(400).json({
        success: false,
        error: 'film_title_display must be a non-empty string when provided.',
      });
    }
    addUpdate('film_title_display = ?', filmTitleDisplay);
  }

  if (film_title_original !== undefined) {
    const filmTitleOriginal = normalizeString(film_title_original);
    if (!filmTitleOriginal) {
      return res.status(400).json({
        success: false,
        error: 'film_title_original must be a non-empty string when provided.',
      });
    }
    addUpdate('film_title_original = ?', filmTitleOriginal);
  }

  if (festival_section !== undefined) {
    const festivalSection = normalizeString(festival_section);
    if (!festivalSection) {
      return res.status(400).json({
        success: false,
        error: 'festival_section must be a non-empty string when provided.',
      });
    }
    addUpdate('festival_section = ?', festivalSection);
  }

  if (updates.length === 0) {
    return res.status(400).json({
      success: false,
      error:
        'Provide at least one field to update (film_id, contact_email, contact_name, film_title_display, film_title_original, or festival_section).',
    });
  }

  updates.push('updated_at = NOW()');

  const db = await createConnectionAsync();

  try {
    await connectAsync(db);

    const updateSql = `UPDATE festival_films SET ${updates.join(', ')} WHERE id = ? AND festival_id = ?`;
    await queryAsync(db, updateSql, [...params, numericId, numericFestivalId]);

    const selectSql = `
      SELECT id, festival_id, film_id, contact_email, contact_name, film_title_display, film_title_original, festival_section, created_at, updated_at
      FROM festival_films
      WHERE id = ? AND festival_id = ?
    `;

    const [client] = await queryAsync(db, selectSql, [numericId, numericFestivalId]);
    await disconnectAsync(db);

    if (!client) {
      return res.status(404).json({ success: false, error: 'Festival film not found.' });
    }

    return res.status(200).json({
      success: true,
      client: shapeFilm(client),
    });
  } catch (error) {
    console.error('Failed to update festival film:', error);
    try {
      await disconnectAsync(db);
    } catch {}
    return res.status(500).json({
      success: false,
      error: 'Failed to update festival film. Check server logs for details.',
    });
  }
}
