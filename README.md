# ROCC Console (front-end demo)

Open `index.html` in a browser, or use the Vercel link. No build step. All plant data is simulated in `js/data.js`. Weather on the map is live (National Weather Service now, Indji once connected).

| File | What it holds |
|---|---|
| `css/styles.css` | All styling. Brand grays and red, plus status colors (red critical, orange high, yellow medium, green OK, blue planned) |
| `js/util.js` | Helpers, the simulated clock (starts 13:40), CSV download |
| `js/data.js` | Fleet from the site cheatsheet, plus simulated alarms, outages, rules, work orders, access, compliance dates, weather and training scenarios |
| `js/logic.js` | UI state, site status, data freshness, alarm-rule engine, breaker cause (switching orders / outages), NERC 30-minute escalation, TO approval windows, alarm shelving and suppression, outage start/end |
| `js/views-monitor.js` | Fleet (overview / grid / table / map), Alarms, AVR & voltage, Site details |
| `js/views-overview.js` | "Airplane overview" (Fleet > Overview): master warning and caution, fleet system lights, site lights by region, drop-down to site systems and equipment |
| `js/views-operate.js` | Outages, Switching orders, Shift turnover with the hourly sweep, Event log, Reports & export |
| `js/views-manage.js` | Alarm rules, Data & tags, Compliance, Site access, Documents, Training (scenarios + control lab), ROCC wall |
| `js/prc.js` | PRC-030 (MBS-104/105): detection rule exactly as the PPC power event flowchart, test events, events with the R1 exclusions and R2/R3/R4 deadlines, power data resolution per site |
| `js/map.js` | Live fleet map (Leaflet, Esri light gray basemap). Kept alive between refreshes; loads Indji alerts from `/api/weather` |
| `api/weather.js` | Vercel function that calls Indji with the key kept on the server. Answers 501 until Indji is set up |
| `vercel.json` | Hosting settings: clean URLs, no search-engine indexing, basic security headers |
| `js/app.js` | Navigation, routing, user switching, horn, dialogs, quick search, event handling, RDP session take-over |

`index.prototype-v1.html` is the previous single-file version, kept for reference.

Limitation: who is using the console is taken from the last name used on this computer, and roles are not checked. Real sign-in needs the back end.

## Demo setup: GitHub and Vercel

This is a demo for showing progress, not a production system. All data is simulated.

**1. Put it on GitHub (once)**

Create an empty private repo on GitHub (no README), then in PowerShell:

```powershell
cd C:\Users\JayanDoshi\downloads\rocc-console
git init -b main
git status        # check that no .xlsx or .csv files are listed
git add .
git commit -m "ROCC console base: front end, live map, Vercel setup"
git remote add origin <repo url>
git push -u origin main
git checkout -b development
git push -u origin development
```

`main` holds the base. New patches go on `development`.

**2. Put it on Vercel (once)**

Vercel > Add New > Project > import the repo. Framework preset: **Other**. No build command, output directory left blank.

- `main` gets the main demo link.
- Every push to `development` gets its own preview link, so patches can be shown without touching `main`.
- To limit who can open it: Project > Settings > Deployment Protection.
- `.gitignore` keeps spreadsheets and `.env` files out of GitHub. `.vercelignore` keeps the tracker spreadsheet and the old prototype off the site.

**3. Each new patch**

```powershell
git checkout development
git add .
git commit -m "Patch N: what changed"
git push
```

When a patch is approved, open a pull request on GitHub from `development` to `main` and merge it.

## Connect Indji (weather on the map)

Weather source, best first: Indji > National Weather Service (live alerts at each site plus NEXRAD radar, free, no key) > sample alerts (offline only).

1. Vercel > Project > Settings > Environment Variables (Production and Preview): `INDJI_API_KEY`, `INDJI_API_SECRET`, and `INDJI_ALERTS_URL` (the Indji address for active alerts; ask Indji support). Optional `INDJI_AUTH`: `basic` (default), `bearer`, `headers` or `query`.
2. Redeploy, then open `/api/weather`. It says whether Indji answered and never shows the key. If it answers 401 or 403, try another `INDJI_AUTH`.
3. If Indji names its fields differently, adjust `toAlerts()` in `api/weather.js`.

The map needs internet for its basemap; offline it falls back to the drawn outline.
