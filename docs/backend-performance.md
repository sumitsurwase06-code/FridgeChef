# Phase 16.7 backend performance

## API usage

- Request `GET /api/v1/pantry?includeSummary=true` on initial load and refresh after edits. The summary covers the whole account even when the list is filtered. Subsequent pages can reuse those totals. The standalone summary endpoint remains available.
- Request `GET /api/v1/scans?view=summary&page=1&limit=10` for history. Pages default to 10 and allow up to 50 records. The compact view includes counts in place of ingredient arrays. Fetch an individual scan for details. Omitting the view keeps the full response.

## Memory and freshness

Recipe matching reads projected records in batches of 64 and periodically trims candidates to the best `page × limit` results. Exact totals and rankings still require evaluating all eligible recipes. Deep pages retain more candidates. Monitor heap usage and latency with representative catalog sizes before increasing page limits.

Each server process reuses shared ingredient metadata and alias maps. Authenticated requests check the database revision so edits become visible on the next request. Catalog writers must increment the revision with each update. Account status and session validity are checked per request. Private responses stay outside the shared cache.

## Deployment and verification

Check index creation for IngredientScan, CookingSession, Recipe, User and PantryItem. If automatic indexing is disabled, run the affected models' `createIndexes()` through the deployment process. Verify the new indexes before considering removal of shorter scan indexes. This change leaves existing database indexes intact.

Run `npm run verify:recipes` from the project root with local MongoDB available, then `npm run audit:ui` for expanded browser checks. The backend performance tests examine MongoDB execution plans for scan history with and without status filters, title-sorted recipes and completed AI cooking history. Each first page returned 10 records after examining at most 10 documents without a blocking sort on isolated fixtures. These checks do not measure production throughput.
