# Prop-IQ

Player prop probability checker — NFL/NBA (sample data for now) + MLB (live
data from the official MLB Stats API, no key required).

## Run it locally

```bash
npm install
npm run dev
```

Then open the URL Vite prints (usually http://localhost:5173).

## What's inside

- `src/App.jsx` — the whole app (UI + logic). This is the file to edit.
- MLB tab calls `statsapi.mlb.com` directly from the browser. If you hit a
  CORS error here, that's the next thing to solve (likely needs a tiny
  proxy/server endpoint).
- NFL/NBA currently use sample/mock data in the same shape the MLB live data
  produces — once we pick data sources for those leagues, we plug them in
  the same way.

## Next steps (ideas)

- Swap NFL/NBA mock data for a real source (TBD).
- Tune the High / Mid-High / Mid / Mid-Low / Low probability buckets.
- Make "last N games" configurable.
- Add favorites / saved searches.
- Package for mobile once the web version is solid.
