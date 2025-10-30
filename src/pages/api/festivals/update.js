import { createConnectionAsync, connectAsync, disconnectAsync, queryAsync } from '../../../lib/db';

function formatDate(value) {
  if (value instanceof Date) {
    return value.toISOString().split('T')[0];
  }
  return value ?? null;
}

export default async function handler(req, res) {
  if (req.method !== 'PUT') {
    res.setHeader('Allow', ['PUT']);
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  const {
    id,
    name,
    start_date,
    end_date,
    client_instructions,
    user_instructions,
    logo,
    userId,
  } = req.body ?? {};

  if (!id) {
    return res.status(400).json({ success: false, error: 'Missing required field: id.' });
  }

  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return res.status(400).json({ success: false, error: 'Festival id must be a positive integer.' });
  }

  const updates = [];
  const params = [];

  const addUpdate = (clause, value) => {
    updates.push(clause);
    params.push(value);
  };

  if (name !== undefined) addUpdate('name = ?', name);
  if (start_date !== undefined) addUpdate('start_date = ?', start_date);
  if (end_date !== undefined) addUpdate('end_date = ?', end_date);
  if (client_instructions !== undefined) addUpdate('client_instructions = ?', client_instructions);
  if (user_instructions !== undefined) addUpdate('user_instructions = ?', user_instructions);
  if (logo !== undefined) {
    addUpdate('logo = ?', logo ? Buffer.from(logo, 'base64') : null);
  }

  if (updates.length === 0) {
    return res.status(400).json({
      success: false,
      error: 'Provide at least one field to update (name, dates, instructions, or logo).',
    });
  }

  updates.push('updated_at = NOW()');

  const db = await createConnectionAsync();

  try {
    await connectAsync(db);

    const updateSql = `UPDATE festivals SET ${updates.join(', ')} WHERE id = ?`;
    await queryAsync(db, updateSql, [...params, numericId]);

    if (userId) {
      await queryAsync(
        db,
        `UPDATE users
         SET festival_id = ?
         WHERE id = ?`,
        [numericId, userId]
      );
    }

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
    console.error('Failed to update festival:', error);
    try {
      await disconnectAsync(db);
    } catch {}
    return res.status(500).json({
      success: false,
      error: 'Failed to update festival. Check server logs for details.',
    });
  }
}
