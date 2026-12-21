# Phase 6.10 recipe verification

From the directory containing the root package.json, use Node 22 with dependencies installed in the root, backend and frontend. Configure the backend as described in the README. Start local MongoDB on 127.0.0.1 port 27017 and install Google Chrome.

```powershell
npm.cmd run verify:recipes
```

The command runs lint, backend tests with both MongoDB suites enabled, frontend tests, the production build and the shared pantry and recipe Chrome workflow. It stops at the first failure. The final success line is `PASS Phase 6 recipe verification`. Tests create temporary database names and clean up their own databases. The browser builds in memory and uses a simulated camera. No manual catalog seed is needed.

## Automated coverage

| Phase | Checks |
| --- | --- |
| 6.1 and 6.2 | Authentication, admin edits, draft visibility, validation, seed reruns, collisions and stable recipe keys |
| 6.3 | Empty and exact inventory and serving limits for every recipe, compatible units, expiry, user isolation and pagination |
| 6.4 and 6.5 | Preference filters, scoring, aliases, optional ingredients, declared allergens and conflict details |
| 6.6 | Discovery, search, retry, filters, mobile dialog, serving updates, checklists and cooking navigation |
| 6.7 | Save, remove, undo, reload and sign-in persistence |
| 6.8 | Distinct bundled image paths, Chrome decoding across the catalog and fallback rendering |
| 6.9 | History isolation, review ownership and pagination, tab switching, rating changes, deletion and cleanup |

## Behavior to account for

- Search keeps literal matches and adds exact canonical ingredient matches for aliases such as tamatar and pyaz.
- The Olives exclusion covers black olives without matching olive oil. Raw Onion conservatively flags an unspecified onion, even when directions may cook it. Explicitly cooked onion is exempt.
- Unsubmitted reviews survive switching tabs within an open recipe. Closing the dialog discards the draft.

## Manual checks before broader release

Test on physical phones and additional browsers. Check keyboard focus and screen-reader announcements, large text, long ingredient names and portrait and landscape layouts. Verify ingredient and allergen labels independently. Automated metadata checks cannot certify dietary safety. Load testing with a much larger catalog and concurrent users remains separate.
