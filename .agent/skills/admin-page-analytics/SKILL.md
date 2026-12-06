---
name: admin-page-analytics
description: Adds a Business Intelligence "Analytics" view to any DialectGo admin page using the shared components in admin/src/components/Analytics (TabBar, AnalyticsMetrics, AnalyticsChart, AnalyticsTable, InsightsBox) plus a pure aggregation util. Use when asked to add analytics, charts, KPIs, insights, "most used …" rankings, or BI tracking to an admin page (Dictionary, Users, Wiki, Notifications, etc.), or to "do the same analytics as the Translation page".
---

# Admin Page Analytics

Reference implementation (read these first and mirror them):
- Generic components: `admin/src/components/Analytics/` (`TabBar`, `AnalyticsMetrics`, `AnalyticsChart`, `AnalyticsTable`, `InsightsBox`, `icons/`, `index.js`)
- Pure aggregations: `admin/src/utils/translationAnalytics.js`
- Page-specific view: `admin/src/components/TranslationTab/TranslationAnalytics.jsx`
- Page wiring: `admin/src/pages/TranslationManagement.jsx` (Review Queue / Analytics view switch)

## 0. Before coding: commit pending work

1. Run `git status --short` and `git diff --stat`.
2. Commit the existing changes in **logical groups**, one per purpose, using Conventional Commits.
   Examples: `fix(admin): …`, `chore(admin): …`, `feat(admin): …`.
3. Don't commit unrelated folders (e.g. `.agents/`, `.agent/`) unless the user includes them.
4. Leave the new analytics work uncommitted for the user to review, unless they ask for a commit.

## 1. Find the data source

- Grep the backend routes (`backend/app/routes/*.js`) for an **existing** admin endpoint that returns the page's raw rows.
  Prefer endpoints guarded by `verifyToken, authorizeRole('admin')`.
- Read the controller/model to learn the exact column names and joined relations. Never guess field names.
- If no endpoint exists, tell the user and propose one. Don't silently point at endpoints that don't exist.
- Fetch with `apiFetch` from `admin/src/services/apiService.js`.

## 2. Reuse or extend the generic components

Do **not** duplicate the components. Import from `../Analytics` (or `../components/Analytics`):

| Component | Key props |
|---|---|
| `TabBar` | `tabs [{key,label,count?}]`, `active`, `onChange`, `idPrefix`, `ariaLabel`. **Text only, no icons.** |
| `AnalyticsMetrics` | `metrics [{label, value, hint?, delta?, icon?, tone: info/success/warning/danger/accent}]`, `columns?` |
| `AnalyticsChart` | `type: line/bar/doughnut`, `title`, `subtitle?`, `labels`, `datasets [{label,data,color?}]`, `horizontal?`, `height?`, `actions?`, `options?` |
| `AnalyticsTable` | `title`, `columns [{key,label,align?,render?}]`, `rows`, `ranked?`, `shareKey?` (0–100 → share bar), `actions?`, `emptyText?` |
| `InsightsBox` | `insights [{text, tone}]` (renders nothing when empty) |
| `AnalyticsIcons` | lucide icons for metric cards. Add new ones to `icons/index.js`. |

If a page needs a new generic capability, extend the shared component in a backwards-compatible way
(e.g. a new optional prop) instead of forking it.

## 3. Write a pure aggregation util

Create `admin/src/utils/<entity>Analytics.js`. It must have no React and no fetching:
plain functions `(rows, …) => data`. Reuse helpers from `translationAnalytics.js` where they fit
(`filterByPeriod`, `previousPeriod`, `percentChange`, `tokenize`, `dailyVolume`, `hourlyDistribution`).
If a helper becomes shared, move it to `utils/analyticsCommon.js`.

Typical functions:
- **Rankings:** "most used X", returning `{ key, label, count, share }` sorted desc and limited.
- **Trend:** daily/weekly counts for a line chart, plus the % change vs the previous period.
- **Distribution:** by hour, by category, or by status (bar/doughnut).
- **summarize(rows):** headline KPIs.
- **buildInsights(...):** returns `[{ tone, text }]` of plain-language, *actionable* findings
  (what it means and what the admin should do).

Sanity-test the util with a quick `node --input-type=module -e "import * as A from './admin/src/utils/<file>.js'; …"` on sample rows.

## 4. Build the page-specific analytics view

Create `admin/src/components/<Entity>Tab/<Entity>Analytics.jsx`. Export it from the folder's `index.js`.

Layout order, top to bottom, inside `.analytics-stack`:
1. Period `TabBar` (7 Days / 30 Days / 90 Days / All Time) in `.analytics-toolbar`.
2. `AnalyticsMetrics`: 4 KPIs, with `delta` vs the previous period where meaningful.
3. `InsightsBox`.
4. The user's specific requests: each one as an `.analytics-grid` pair of `AnalyticsChart` + `AnalyticsTable`.
   Use a `TabBar` in the chart's `actions` slot for sub-toggles (e.g. Input/Output).
5. BI section: trend line, peak hours, category mix.

Compute everything in a single `useMemo` keyed on `[rows, period]`. Show `CardSkeleton`/`ChartSkeleton`
from `components/fallbacks` while loading, and an `.info-box.danger` on error.

## 5. Wire into the page

Add a top-level text-only view switch with `TabBar`, e.g. `[{key:'list',label:'…'},{key:'analytics',label:'Analytics'}]`.
Render it on every branch (loading/normal/analytics). The analytics view fetches its own data.

## 6. Propose BI extensions

After implementing, give the user a table of further BI ideas for that page. Cover effectiveness
(quality, satisfaction, error rates), efficiency (speed, throughput, admin workload), adoption
(growth, retention), and data gaps (what's missing and should be curated). Mark which ones need new
backend data or logging.

## 7. Styling & verification

- Use the existing classes in `admin/src/index.css`: `.analytics-*`, `.share-*`, `.metric-*`, `.insights-*`,
  `.chart-container`, `.stat-card`, `.badge-*`, `.tab-bar`. Only append new CSS when nothing fits.
  No Tailwind, no new dependencies (Chart.js + react-chartjs-2 are already installed).
- Verify with `./node_modules/.bin/vite build --outDir ../.build-check` inside `admin/`, then delete `../.build-check`.
  If `npx`/`node` isn't on PATH, prepend the nvm/homebrew bin dirs.
- Mention scaling: client-side aggregation is fine for small data. Recommend moving it to a backend endpoint once rows reach the tens of thousands.
