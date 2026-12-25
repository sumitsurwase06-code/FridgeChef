# Phase 7.10 nutrition verification

Use Node 22, dependencies installed in the root, backend and frontend, local MongoDB on 127.0.0.1 port 27017 and Google Chrome. Follow the README for backend configuration. From the project root run

```powershell
npm.cmd run verify:nutrition
```

The command validates the nutrition reference, then runs the shared lint, MongoDB integration tests, frontend tests, production build and headless Chrome workflow. The tests use temporary databases and seed their own fixtures. The command stops on failure. Look for `PASS Phase 7 nutrition verification` after the shared recipe checks.

| Phase | Verification coverage |
| --- | --- |
| 7.1 | Reference uniqueness, source coverage, lookup aliases, validation and repeat seeding |
| 7.2–7.3 | Recipe calculations, serving changes, optional ingredients, conversions, missing values and rounding |
| 7.4 | Goal validation, account isolation, storage failure recovery and deletion |
| 7.5 | Fractional servings, recipe snapshots, manual entries, editing, moving and deleting meals |
| 7.6 | Dashboard date selection, totals, missing values, sodium limits and goal refresh |
| 7.7 | Seven and thirty day trends, calendar boundaries, privacy and mobile layout |
| 7.8 | Weekly comparisons, incomplete data, exclusions and suggested servings |
| 7.9 | Weekly and monthly boundaries, leap day, diary consistency, downloaded CSV contents and missing fields |

The cross-module regression test logs a half serving, increases it beyond a saved sodium limit and deletes it. It checks the diary, trends, insights and calendar reports against the same entry. The CSV check reads the downloaded file and verifies known totals, blank values, all dates and omission of the fixture email and food name.

These checks verify software behavior against the included nutrition references. Real portion weights and nutrient values may vary. The browser workflow uses Chrome with simulated mobile viewport sizes.
