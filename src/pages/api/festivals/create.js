import { createConnectionAsync, connectAsync, disconnectAsync, queryAsync } from '../../../lib/db';

function formatDate(value) {
  if (value instanceof Date) {
    return value.toISOString().split('T')[0];
  }
  return value ?? null;
}

export default async function handler(req, res) {
  // ✅ Only allow POST
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  // ✅ Parse and validate input
  const { name, start_date, end_date, client_instructions, user_instructions, logo, userId } = req.body ?? {};
  if (!name || !start_date || !end_date) {
    return res.status(400).json({
      success: false,
      error: 'Missing required fields: name, start_date, or end_date.',
    });
  }

  const db = await createConnectionAsync();
  try {
    await connectAsync(db);

    // ✅ Insert new festival (logo can be base64, NULL, or binary buffer)
    const insertSql = `
      INSERT INTO festivals
      (name, start_date, end_date, logo, client_instructions, user_instructions, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, NOW(), NOW())
    `;

    const insertParams = [
      name,
      start_date,
      end_date,
      logo ? Buffer.from(logo, 'base64') : null,
      client_instructions ?? null,
      user_instructions ?? null,
    ];

    const insertResult = await queryAsync(db, insertSql, insertParams);
    const newId = insertResult.insertId;

    if (userId) {
      await queryAsync(
        db,
        `UPDATE users
         SET festival_id = ?
         WHERE id = ?`,
        [newId, userId]
      );
    }

    // ✅ Fetch the newly inserted row
    const selectSql = `SELECT id, name, start_date, end_date, client_instructions, user_instructions, logo FROM festivals WHERE id = ?`;
    const [festival] = await queryAsync(db, selectSql, [newId]);

    await disconnectAsync(db);

    return res.status(201).json({
      success: true,
      festival: festival
        ? {
            id: festival.id,
            name: festival.name ?? null,
            start_date: formatDate(festival.start_date),
            end_date: formatDate(festival.end_date),
            client_instructions: festival.client_instructions ?? null,
            user_instructions: festival.user_instructions ?? null,
            logo: festival.logo ? festival.logo.toString('base64') : null,
          }
        : null,
    });
  } catch (error) {
    console.error('Failed to create festival:', error);
    try {
      await disconnectAsync(db);
    } catch {}
    return res.status(500).json({
      success: false,
      error: 'Failed to create festival. Check server logs for details.',
    });
  }
}
