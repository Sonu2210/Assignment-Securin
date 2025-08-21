const fs = require('fs');
const path = require('path');
const db = require('./database');

function toNullableNumber(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const s = String(v).trim();
  if (!s || s.toLowerCase() === 'nan') return null;
  const num = Number(s.replace(/[^\d.]/g, ''));
  return Number.isFinite(num) ? num : null;
}

function cleanNutrients(n) {
  if (!n || typeof n !== 'object') return JSON.stringify({});
  const clean = {};
  for (const [k, v] of Object.entries(n)) {
    if (v == null) { clean[k] = null; continue; }
    const num = toNullableNumber(v);
    // store numeric fields as numeric-strings (so CAST works), else keep original string
    clean[k] = (num !== null) ? String(num) : (typeof v === 'string' ? v : null);
  }
  return JSON.stringify(clean);
}

function run() {
  const dataPath = path.join(__dirname, 'recipes.json');
  const raw = fs.readFileSync(dataPath,'utf-8');
  const recipes = JSON.parse(raw);

  const insert = db.prepare(`
    INSERT INTO recipes (cuisine, title, rating, prep_time, cook_time, total_time, description, nutrients, serves)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertMany = db.transaction((rows) => {
    // clear table for idempotent seeding
    db.exec('DELETE FROM recipes');
    for (const r of rows) {
      try {
        insert.run(
          r.cuisine?.toString().trim() || null,
          r.title?.toString().trim() || null,
          toNullableNumber(r.rating),
          toNullableNumber(r.prep_time),
          toNullableNumber(r.cook_time),
          toNullableNumber(r.total_time),
          r.description?.toString().trim() || null,
          cleanNutrients(r.nutrients),
          r.serves?.toString().trim() || null
        );
      } catch (e) {
        console.error('Insert failed for:', r.title, e.message);
      }
    }
  });

  insertMany(recipes);
  const count = db.prepare('SELECT COUNT(*) as c FROM recipes').get().c;
  console.log('Seed complete:', count, 'records');
}

run();
