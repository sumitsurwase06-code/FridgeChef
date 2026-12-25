# Phase 16.10 UI and performance verification

Run from the repository root with dependencies installed, local MongoDB running, Chrome and Edge available, and a host that permits Playwright browsers.

```powershell
node node_modules/playwright-core/cli.js install firefox webkit
npm --prefix frontend run verify:ui
```

The full command builds the app, checks bundle budgets, exercises failed imports, the public tour and offline recovery, runs the browser matrix and audits the authenticated workflows. Any failed check stops the command. To run individual checks independently after a build, use the following commands.

```powershell
npm --prefix frontend run test:browsers -- chrome msedge
npm --prefix frontend run test:browsers -- firefox webkit
npm run audit:ui
```

The browser smoke tests use a local preview with external requests blocked, simulated signed-out responses and a fresh context for each size. They cover landing, login and registration at 1440 and 390 pixels, touch navigation, Escape focus recovery and keyboard activation. Firefox uses a touch-enabled viewport. The PWA test checks the worker separately. Browser timings and screenshots are in `frontend/ui-audit/verification`. Each run replaces metrics.json.

## Local results

Chrome and Edge passed both sizes. Windows Code Integrity prevented Playwright Firefox and WebKit from loading required libraries. Their Linux CI checks are pending. WebKit coverage does not establish Safari compatibility.

| Chrome mobile profile | First contentful paint | Heading observed |
| --- | ---: | ---: |
| Local preview | 112 ms | 218 ms |
| 200 ms latency, 1.6 Mbps down, 750 kbps up | 1,336 ms | 1,597 ms |

These are single local samples. The heading check measures elapsed browser time when automation detects the heading. Budgets are 5 seconds normally and 12 seconds under throttling. Initial JavaScript measured 438,866 bytes against a 500,000 byte limit. All JavaScript measured 871,947 bytes against a 1,000,000 byte limit.

The Chrome workflow uses synthetic accounts, a temporary database and simulated camera and AI responses. All 40 states passed overflow and image alt checks at 320, 375, 768 and 1360 pixels. Axe reported zero violations at 375 and 1360 pixels. Review the gallery in `frontend/ui-audit/index.html` and per-control hints in `results.json`. The 375 pixel visual review showed consistent navigation, typography and primary actions. Small inline links and compact controls remain manual touch checks.

## Phase 17.6 browser verification

The Windows rerun passed both public and signed-in desktop and touch checks in Chrome 159, Edge 159 and Playwright Firefox 162.0.1. The throttled Chrome check also passed. Windows Code Integrity blocked WebKit dependencies before launch. Linux CI and native Safari results are pending.

Use the dependencies and MongoDB setup described above. The public suite needs a production build. The signed-in suite builds in memory. Select individual browsers by appending their names after `--`, for example `npm run verify:browsers -- chrome msedge`.

```powershell
npm run build
npm --prefix frontend run test:browsers
npm run verify:browsers
```

The public checks open a sample recipe, wait for its image to decode, return to the recipe section and verify focus. They also check that a signed-out visitor opening a saved recipe route reaches sign-in, receives field validation and can navigate to registration.

The signed-in suite uses separate accounts for each browser and viewport. It exercises the full registration, scanner, pantry, planner, cooking and diary journey, including closing and reopening the recipe dialog with Escape. Desktop uses 1360 × 950 and touch uses 375 × 812. Firefox uses a touch viewport without mobile browser emulation. Check `frontend/ui-audit/browser-journeys.json` for versions and results. A failed launch or journey returns a nonzero exit code. The existing `npm run verify:e2e` command still targets Chrome.

### Native Safari on macOS

Use a Mac with Safari WebDriver automation already authorized and a running local MongoDB. Start `safaridriver -p 4444` in one terminal. In another, run `npm run verify:safari` from the project root. The check creates and closes a Safari automation session using the local driver. Stop the driver after the run. This covers the shared public checks only. Record native Safari and iPhone results separately from Playwright WebKit.

## Device sign-off still needed

- On iPhone Safari and Android Chrome, check portrait and landscape navigation, keyboard overlap on registration, tap targets, camera permission denial and manual entry.
- On desktop Safari, check keyboard navigation, recipe dialogs, focus restoration and failed network recovery.
- With VoiceOver or TalkBack, verify labels, errors and cooking step announcements. Check installed launch and offline retry on a real phone.
- Record the device, OS, browser version, date and failures before release.
