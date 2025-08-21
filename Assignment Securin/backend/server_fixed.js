const express = require('express');
const db = require('./database');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;

// Parse operators like >=4.5, <=400, =3
function parseFilter(filter) {
  if (!filter) return null;
  const m = String(filter).trim().match(/^(<=|>=|=|<|>)(.+)$/);
  if (!m) return null;
  const op = m[1];
  const value = Number(m[2]);
  if (Number.isNaN(value)) return null;
  return { op, value };
}

// Endpoint 1: paginated & sorted by rating desc
app.get('/api/recipes', (req, res) => {
  let page = parseInt(req.query.page, 10) || 1;
  let limit = parseInt(req.query.limit, 10) || 10;
  if (limit < 1) limit = 10;
  if (page < 1) page = 1;
  const offset = (page - 1) * limit;

  const total = db.prepare('SELECT COUNT(*) as c FROM recipes').get().c;
  const rows = db.prepare(`
    SELECT id, title, cuisine, rating, prep_time, cook_time, total_time, description, nutrients, serves
    FROM recipes
    ORDER BY rating DESC
    LIMIT ? OFFSET ?
  `).all(limit, offset);

  res.json({
    page, limit, total,
    data: rows.map(r => ({ ...r, nutrients: JSON.parse(r.nutrients) }))
  });
});

// Endpoint 2: search with filters
// Query params: calories (e.g., <=400), title (partial), cuisine (exact), total_time (op+val), rating (op+val)
app.get('/api/recipes/search', (req, res) => {
  const { calories, title, cuisine, total_time, rating } = req.query;

  const where = [];
  const params = [];

  if (title) {
    where.push('LOWER(title) LIKE ?');
    params.push(`%${String(title).toLowerCase()}%`);
  }
  if (cuisine) {
    where.push('LOWER(cuisine) = ?');
    params.push(String(cuisine).toLowerCase());
  }
  if (total_time) {
    const f = parseFilter(total_time);
    if (!f) return res.status(400).json({ error: 'Invalid total_time filter' });
    where.push(`total_time ${f.op} ?`);
    params.push(f.value);
  }
  if (rating) {
    const f = parseFilter(rating);
    if (!f) return res.status(400).json({ error: 'Invalid rating filter' });
    where.push(`rating ${f.op} ?`);
    params.push(f.value);
  }
  if (calories) {
    const f = parseFilter(calories);
    if (!f) return res.status(400).json({ error: 'Invalid calories filter' });
    // Seed stores numeric-only string for calories when parseable.
    where.push(`CAST(json_extract(nutrients, '$.calories') AS REAL) ${f.op} ?`);
    params.push(f.value);
  }

  const sql = `
    SELECT id, title, cuisine, rating, prep_time, cook_time, total_time, description, nutrients, serves
    FROM recipes
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY rating DESC
  `;

  try {
    const rows = db.prepare(sql).all(...params);
    res.json({ data: rows.map(r => ({ ...r, nutrients: JSON.parse(r.nutrients) })) });
  } catch (e) {
    res.status(500).json({ error: 'Query failed', detail: e.message });
  }
});

app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));
