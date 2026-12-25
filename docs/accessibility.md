# Phase 16.5 accessibility

## Keyboard and screen reader behavior

- Tab to the skip link on public and signed-in pages. Enter moves focus to the main landmark. The signed-in sidebar marks the current page. A route change updates the document title and moves focus to the new heading unless the destination has a more specific target.
- On the public mobile menu, Escape closes the menu and focuses the toggle. The app drawer and editors use native modal dialogs. Tab and Shift+Tab navigate their controls. Escape respects unsaved edits and pending operations.
- Login, registration and password validation move focus to the first invalid field. Shared fields use associated labels, invalid state and descriptions. The scanner has one visible keyboard control with file format instructions.
- The meal planner announces the recipe, meal, servings and date. Users can select a move handle, choose a destination or press Escape to cancel.
- Focus uses a high-contrast outline with a dark separator. Forced colors use the system highlight. Reduced motion disables CSS animations, smooth scrolling and transitions. Component animations use the same CSS media query.

## Repeatable checks

Run from the project root with Chrome and local MongoDB available.

- `npm run test:frontend` covers interface behavior and tests shared palette pairs at 4.5 to 1 for ordinary text and 3 to 1 for form borders.
- `npm run audit:ui` builds the frontend in memory and uses synthetic accounts. It checks keyboard behavior and runs axe-core in 37 states at 375 and 1360 CSS pixels. The audit fails on reported violations or horizontal document overflow. In `frontend/ui-audit/results.json`, the accessibility array contains rule IDs, affected selectors, failure descriptions and help links. The 320 and 768 pixel captures are layout checks only.

## Manual release checks

Run these with NVDA and Chrome or Firefox, then VoiceOver and Safari. Automated results cannot establish full WCAG conformance.

1. Navigate by headings and landmarks. Check the current navigation item and route title. Confirm that the registration errors are announced in context.
2. Open a recipe, change servings, check an ingredient and close the dialog. Verify meaningful announcements and focus restoration. Repeat with the mobile drawer and unsaved changes prompt.
3. Move a planned meal without a pointer. Verify that dates and meal names are clear when spoken.
4. Check focus visibility at 200% and 400% zoom, forced colors and reduced motion. Inspect text over images and any states that automated contrast checks cannot evaluate.
