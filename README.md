# Beyond Continent Logistics: Frontend

React + TypeScript + Vite. See the main README one level up for setup, configuration and deployment.

```bash
npm install
cp .env.example .env
npm run dev      # http://localhost:5173 (proxies /api to the Django backend on port 8000)
```

Source layout: `src/api` (HTTP client), `src/context` (auth and data), `src/components` (layout, UI kit, charts, map), `src/pages` (one file per screen).
