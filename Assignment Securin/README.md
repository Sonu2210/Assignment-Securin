# Recipes Assignment — Solution

## Backend (SQLite + Express)
- Endpoints
  - `GET /api/recipes?page=&limit=` — paginated, sorted by rating desc
  - `GET /api/recipes/search?calories=<=400&title=pie&cuisine=...&total_time=>=30&rating=>=4.5`
- Handles `NaN`/invalid numeric values by storing **NULL**.
- Stores `nutrients` as JSON text (SQLite JSON1-friendly).

### Run
```bash
cd backend
npm install
# copy your original recipes.json into backend/ if not present
node seed_fixed.js   # or: npm run seed
node server_fixed.js # or: npm start
```

## Frontend (Vanilla HTML+JS)
Open `frontend/index.html` in a static server (or directly in the browser if CORS allows). It calls the above APIs and implements:
- Table with columns: Title (truncated), Cuisine, Rating (stars), Total Time, Serves
- Row click opens right-side drawer with Description, expandable Total/Cook/Prep, and Nutrition table
- Field-level filters wired to `/api/recipes/search`
- Pagination with page-size selector **15–50** and “no results” fallbacks
