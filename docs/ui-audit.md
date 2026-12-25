# Phase 16.1 UI audit

FridgeChef AI | Existing interface | 24 December 2026

**Phase 16.1 baseline.** Navigation affects every signed-in page. The status page was the only original capture with document-level horizontal scrolling. Preserve the readable guided cooking step, the recipe detail action bar and the scanner's manual fallback.

## Evidence and limits

Run `npm run audit:ui` from the project root with Chrome, local MongoDB and the project dependencies installed. Open [the local gallery](../frontend/ui-audit/index.html) and filter by viewport. Select a screenshot for its original resolution. [Raw measurements](../frontend/ui-audit/results.json) include page height, browser title, headings, controls and images. These generated files are ignored by Git and replaced on the next run.

The runner uses the production frontend build in memory, an isolated temporary database, synthetic accounts, simulated camera input and simulated AI responses. It exercises the existing browser workflow and checks for uncaught page errors. It records 37 states at 320 x 568, 375 x 812, 768 x 1024 and 1360 x 950. The widths are CSS pixels. Images show the viewport at the top of the document. Measurements cover the rendered document, including content below the fold. Filenames combine the view key below with the width, for example `status-768.jpg`.

The findings below describe the Phase 16.1 baseline. Phase 16.2 changed the tablet status grid. Phase 16.3 added the 320 px viewport and a guard against horizontal document overflow. A passing run requires all 148 captures, zero horizontal document overflow and completion of the browser workflow. It does not mean that all UI issues are resolved. A target under 24 px in either dimension is a review hint. A checkbox may have a large clickable label, and a dialog can leave background controls in the DOM. Name checks approximate accessible names. Check the browser accessibility tree and keyboard behavior before classifying a violation. Device keyboards, screen readers, contrast measurements, real network conditions, live Gemini, Safari and Firefox remain untested here.

## First fixes and acceptance checks

| Priority | Evidence | Proposed change and retest |
| --- | --- | --- |
| High | The mobile overlay in `layouts/AppLayout.jsx` uses a backdrop and a sidebar. The toggle is behind the overlay. There is no drawer Escape handler, focus containment or focus return. | Add an accessible close control, move focus into the drawer, keep the page behind it inert, close on Escape and restore focus to the toggle. Test Tab and Shift+Tab at 375 and 768 px. |
| High | `status-768.jpg` shows adjacent status badges colliding. The long temporary database name contributed to 78 px of document overflow. The panel uses three columns from the medium breakpoint in `components/common/SystemStatusPanel.jsx`. | Stack cards until their contents fit. Wrap badge rows and long values. Test short and long database names at 320, 375, 768, 1024 and 1360 px. Expect readable labels, no overlap and zero page overflow. |
| High | `components/common/ErrorBoundary.jsx` renders the exception message. Try Again clears component state only. The previously reported dashboard module-load failure was not reproduced in this run. | Simulate an unavailable lazy chunk. Offer a clear reload and a route home. Keep technical paths out of user-facing text and avoid automatic reload loops. |
| High | `features/scanner/components/ImageDropzone.jsx` has a keyboard-enabled button wrapper around a visually hidden, unnamed file input. All three widths flagged that input. | Expose one named upload action with a visible focus ring. Verify Tab, Enter, Space, picker cancellation and return focus with a keyboard. |
| Medium | All views share the browser title from `frontend/index.html`. The status page has no H1. The sidebar shows selection visually without aria-current. | Give routes distinct titles, mark the current navigation destination and give status a page heading. Test using back and forward navigation. |
| Medium | Shared pill buttons in `components/ui/Button.jsx` coexist with page-specific shapes, heights and disabled styles. Native confirmations appear in cooking, diary, shopping, recipes and chat. | Define primary, secondary, destructive and icon controls in 16.2. Use a consistent confirmation pattern with a named target, Cancel and focus return. Preserve existing undo behavior. |
| Medium | The footer says authentication and AI are future features. Public recipe and diagnostics copy uses internal phase numbers. | Replace development milestones with current capabilities. Keep the sample-recipe disclosure. Review the public footer, preview, diagnostics and profile together. |

## Page review

Paths below are relative to `frontend/src` unless stated otherwise. Each row identifies a capture key and a specific follow-up. Capture keys describe the tested state, not every state available on the page.

| View | Finding and next check |
| --- | --- |
| landing | The mobile hero has clear primary and secondary actions. The full document measured 8,652 px at 375 px wide. Shorten repeated sections and test how quickly visitors reach the first recipe. |
| public-recipe | Keep the sample label. Replace the Phase 2 explanation with a short distinction between sample and personalized recipes. |
| status | Fix the three-column layout and missing page heading. Remove internal build-stage wording. |
| not-found | Keep the route back home. Use a single styled link instead of nesting the shared button inside a link. Verify a single keyboard stop. |
| login, registration | Labels and password toggles are present. The alternate account links, Create one and Sign in, are small inline targets. Add space around them and test with the software keyboard open. |
| onboarding-1 to onboarding-5 | Diet, cuisines, exclusions, cooking preferences and review show progress. During a transition the step counter can advance before the old heading disappears. Align the counter, heading and focus. Verify Back preserves choices and that users can review exclusions before submitting. |
| dashboard-empty, dashboard | Quick add and scanner actions are visible before inventory. Five stock metrics fill the first phone screen. Surface urgent batches earlier and make the small Update action easier to tap. |
| pantry | The first phone screen contains five counters and filters before any inventory row. Give search and the first batch priority. Keep filter state visible when filters collapse. |
| scanner | Manual Entry wraps onto a separate row at 375 px. Keep all three modes easy to discover. Retain manual entry after a failed scan and resolve the upload focus issue. |
| scan-results | Confirm Ingredients appears before the editable rows. Add a review count and an end-of-list confirmation so the user can check quantities first. |
| scan-history | The header and body repeat Scan History. Failed wraps onto a separate filter row. Use one heading and a consistent filter group. Keep status text alongside color. |
| recipes | The query hint is visibly cut off and the first image starts near the bottom of the phone viewport. Shorten the hint and move secondary filters behind an active-filter count. |
| recipe-detail | The sticky cooking action, serving selector and ingredient checklist are useful. Check keyboard traversal within the dialog and that the final row can scroll above the action bar. Keep ingredient labels clickable. |
| saved | A single saved dish has the full filter panel above it. Default to compact search and retain the distinction between bookmarks and AI recipes. Preserve Undo. |
| nutrition | Clear goal cards and explicit missing goals. Increase the Today target and distinguish goal deletion from day navigation. |
| diary | Values such as 187.294 kcal and 9.966 g imply unnecessary precision. Round for display only and keep incomplete values distinct from zero. |
| meal-planner | Day controls, dietary notes, keyboard instructions and multiple status messages push meals below the first phone screen. Keep dietary warnings visible, collapse secondary help and announce the latest action once. |
| shopping-list | The list shows useful purchase progress. Rename and Delete are close to routine controls. Group list management separately, enlarge targets and pluralize quantities such as 2.5 pieces. |
| guided-cooking | The current instruction and Next step are easy to find. Preserve this layout. Increase the Back to recipes target and verify long instructions with timers and voice controls visible. |
| ai-chef, ai-conversation | Starter prompts are clear. The composer and follow-up actions consume much of the phone viewport. Test with the keyboard open and ensure the latest answer and Send remain reachable. |
| profile | Name editing and read-only email are separated. Replace the phrase about this phase with a direct explanation of what the user can change. |
| settings | The preferences, password, sessions and deletion sections span several screens. Add section navigation, indicate unsaved changes and keep account deletion separate from ordinary saves. |

## Administration

The eight section controls occupy five rows on the 375 px overview. Content begins about 390 px down. Keep the selected section visible, offer a compact section chooser on phones, and retain the desktop navigation. Recheck that switching sections locks protected activity and that a denied refresh removes privileged content.

| Capture | Follow-up |
| --- | --- |
| admin-overview | Group the most useful metrics above the chart. Retain refresh time, keyboard access to daily counts and password confirmation for activity. |
| admin-users | Keep confirmation feedback near the affected account. Verify that a successful session revocation remains clear while results reload. |
| admin-recipes | Preserve image preview and publication confirmation. Add an unsaved draft warning before changing sections or closing the editor. |
| admin-ingredients | Distinguish locked names and aliases visually from editable fields. Preserve validation messages and user input on conflict. |
| admin-nutrition | Keep the 100 g basis and preview weight distinct. Show a loading state during fetch instead of presenting Reload records before a failure. |
| admin-ai | The selected feature changes the totals while the hourly chart stays global. Keep the scope prominent and distinguish absent pricing from zero cost. |
| admin-reviews | The first phone screen ends in filters. Show pending count earlier and group filters compactly. Preserve permanent deletion confirmation. |
| admin-system | Keep the last successful timestamp and stale-data alert. Verify the auto-refresh label activates the checkbox and the interval selection survives a refresh. |

## Delivery order

1. **16.2** Inventory the shared Button, IconButton, Input and Modal components alongside custom controls. Define type, spacing, focus, disabled, busy and destructive states. Pilot them on the scanner and recipe filters.
2. **16.3 and 16.5** Address status overflow, drawer focus, upload controls, route titles and tap targets. Retest at the captured widths plus 320 px, with long names and browser zoom.
3. **16.4 and 16.6** Test interrupted saves, failed route imports, empty lists and loading transitions. Capture performance traces before choosing bundle or rendering changes.
4. **16.7 through 16.10** Measure API behavior separately, review offline privacy, replace preview copy and repeat the audit in other browsers and on physical devices. Compare the same seeded states.
