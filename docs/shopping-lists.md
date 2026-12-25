# Shopping lists

## Export, print and share (Phase 9.9)

Open a nonempty shopping list and choose **Export, print or share**. Review the preview before sending. **Current results** follows the search and purchase filters, including matching rows in collapsed categories. **All still to buy** and **Entire list** ignore the search. Notes are excluded until you select **Include item notes**.

- **Download CSV** saves the selected rows with quantities, units, categories and purchase status. Spreadsheet formula prefixes are escaped.
- **Print** opens the browser print dialog. Choose a printer or Save as PDF where available. Disable browser headers and footers if you want to omit the page URL.
- **Copy text** copies the grouped checklist. If clipboard access is blocked, copy the preview manually.
- **Share** opens the device share menu when supported and otherwise uses the copy action.

Text and print include the list name. Sharing sends a snapshot with no live access to the list. These actions run in your browser and do not change shopping or pantry records.

## Transferring purchases (Phase 9.8)

Check groceries, choose **Transfer to pantry**, review the selection and choose a storage location. The review includes checked rows hidden by search or filters. Transfer different storage locations in separate selections. Each purchase becomes a separate pantry batch with its quantity, unit, category and notes. Add expiry dates in Pantry as needed.

Transferred rows stay checked and locked. Clearing them does not remove their pantry batches. If interrupted, reload the shopping list and retry pending rows before clearing them. A pending row keeps its original storage location. The server identifies each batch by the original shopping item ID so a retry cannot add the same stock twice.

Send an authenticated `POST /api/v1/shopping-lists/:listId/transfer` with the list detail's numeric `revision`, unique purchased `itemIds` and `storageLocation`. The response includes the updated `data.list`. A conflict requires reloading the list. Multiple batch writes can complete independently during an interruption.

## Grocery categories (Phase 9.7)

Open **Shopping List** and choose **By category** to group groceries into sections. Each heading shows purchases across the whole category, even when a search or filter hides some items. Expand or collapse individual sections, or choose **List order** to see the original order. The browser remembers your view when local storage is available.

New items default to **Automatic based on name**. FridgeChef checks the ingredient catalog and known aliases, so Milk goes under Dairy and Tamatar under Vegetable. Unrecognized names go under Other. Choose a category manually to override the suggestion, or edit an existing item to move it. Previously saved lists keep their existing category assignments.

API clients can omit `category` when creating a list or adding an item to use automatic assignment. Sending an explicit category, including `other`, bypasses detection. Editing a name alone preserves the saved category.

## Combining duplicate ingredients (Phase 9.6)

When creating a list, adding an item, or importing groceries, FridgeChef combines matching unpurchased rows. Open **Combined quantities** before importing to see the resulting totals for the affected ingredients. For example, adding 250 g of Tamatar to 1 kg of Tomato gives 1.25 kg of Tomato. Pantry subtraction happens before merging.

Matching uses known ingredient aliases and compatible units. The first matching row keeps its ID, name and unit. Distinct note lines are retained. Checked purchases, incompatible units and sums that exceed the quantity or notes limits stay separate. Editing an individual row changes only that row. Existing duplicates are combined when a matching item is added.

The pantry preview endpoint accepts an optional destination `listId` and an optional `subtract` boolean. With `subtract: false` it previews full quantities without issuing a pantry revision. The `totals` array includes matching unpurchased quantities on the destination list. Saving uses the latest list contents, so simultaneous additions are included.

## Subtract pantry stock (Phase 9.5)

Recipe and meal planner shopping previews start with **Subtract pantry stock** on. Select the ingredients you need. Fully covered rows show **In pantry** and are omitted from the list. Partially covered rows show the remaining amount and the full requirement. Turn the option off to buy full quantities.

For example, two dishes each need 200 g of rice. With 0.3 kg on hand, only 100 g goes on the list. Required rows take priority over optional extras. Changing the selection recalculates the allocation. Expired and archived batches are excluded. Mass, volume and piece counts are kept separate.

This calculation never edits or reserves pantry stock. Separate imports can reuse the same stock, so preview the entire week together when shopping for several days.

For the API, send the recipe or plan import payload without `name` or `listId` to authenticated `POST /api/v1/shopping-lists/pantry-preview`. The response includes `quantities` in selected index order and a `pantryRevision`. Supply this revision with the same selection and a destination on import. The server recalculates the amounts and rejects a changed result with 409. Fully covered selections return 400 on import. Omitting the revision imports full quantities.

## Shopping from the meal planner (Phase 9.4)

In **Meal Planner**, open a day or week containing scheduled dishes and choose **Shop this day** or **Shop this week**. Each dish has its own ingredient rows, scaled to its planned servings. Optional extras start unchecked. The preview reports how many dishes were skipped because they were unavailable or conflicted with current dietary settings.

Review the combined groceries, then save to a new or existing list. Pantry quantities stay unchanged. If the plan changes, choose **Refresh preview** and review your selections again.

1. Request `GET /api/v1/shopping-lists/from-plan/preview?start=2040-12-31&days=7` with authentication. Use 1 or 7 days. The start and end dates are inclusive.
2. Send `POST /api/v1/shopping-lists/from-plan` with the same `start`, numeric `days`, returned `revision`, unique zero-based `indices` into the preview ingredients, and either `name` (create) or `listId` (append).
3. The server recalculates eligible ingredients for the signed-in account. An outdated selection or insufficient list capacity returns 409 without writing any items.

## Shopping from a recipe (Phase 9.3)

Adjust servings in a published recipe, then choose **Ingredients → Add to shopping list**. Required ingredients start selected. Include optional extras or uncheck anything you already have. Choose a new name or an existing list, review the quantities and select **Add selected**. Follow **View shopping list** to check the result.

Each import adds to the quantities still to buy. Check your list before repeating an import.

Send an authenticated `POST /api/v1/shopping-lists/from-recipe` with the recipe ID, version, serving count and unique zero-based ingredient positions.

```json
{"recipeId":"665000000000000000000001","version":0,"servings":4,"indices":[0,2],"name":"Dinner"}
```

Use `listId` instead of `name` to append (200) instead of creating a list (201). The server scales quantities for 1–50 servings. A changed recipe version or insufficient list capacity returns 409 without adding any rows.

## Shopping interface (Phase 9.2)

Choose **Shopping List** in the sidebar or open `/app/shopping-list`. Create a named list and use **Add item** to enter a quantity, unit, category and optional notes. Select the pencil to edit a row. Check or uncheck items to update the progress bar. Progress covers the whole list, even when a filter is active.

Search by name, notes or category and switch between **All**, **To buy** and **Purchased**. **Clear purchased** removes checked items across the entire list after confirmation. The bin beside an item removes that item. **Delete list** removes the whole list. None of these actions affect pantry quantities.

Use **All lists** to switch lists. The overview shows 12 lists per page with recently updated lists first. Each detail link retains its list ID on reload and requires the owning account.

## Shopping list API (Phase 9.1)

All paths below are relative to `/api/v1/shopping-lists`. Use the signed-in account's bearer token. The server determines ownership and returns private, uncached responses. A list and its items live in one MongoDB document.

| Method | Path | Result |
| --- | --- | --- |
| GET | `/?page=1&limit=20` | List summaries sorted by most recent update, with pagination |
| POST | `/` | Create a named list, optionally with items (201) |
| GET | `/:listId` | Read a list with items |
| PATCH | `/:listId` | Rename using the name field |
| DELETE | `/:listId` | Delete a list and its items (204) |
| POST | `/:listId/items` | Add one item (201) |
| PATCH | `/:listId/items/:itemId` | Update one or more item fields |
| DELETE | `/:listId/items/:itemId` | Remove an item |
| DELETE | `/:listId/items/purchased` | Remove only checked items |

Example creation request

```json
{
  "name": "Weekly groceries",
  "items": [
    { "name": "Rice", "quantity": 1.5, "unit": "kg", "category": "grain", "notes": "Brown" },
    { "name": "Milk", "quantity": 1, "unit": "l" }
  ]
}
```

List summaries appear in `data.lists` with `data.pagination`. The default page size is 20 and the maximum is 100. Single-list and item operations return `data.list` including item IDs, except list deletion. Each list includes total, purchased and remaining counts in item rows. Send `{"purchased":true}` to check an item or false to uncheck it. Neither action changes pantry inventory.

Names allow 1–80 trimmed characters. Quantities must be positive numbers up to 1,000,000. Units are piece, g, kg, ml, l, cup, tbsp and tsp. Categories use the pantry options. Notes allow 500 characters. Purchased defaults to false. Each list supports up to 500 items after merging. Add items in separate calls if the initial request would exceed the application's 100 KB limit.

Invalid requests return 400, unauthenticated requests return 401, and missing or inaccessible lists and items return 404. Adding to a full list returns 409. Item writes are atomic and scoped to their owner and parent list.

## Phase 9.10 verification

From the project root with dependencies installed, Chrome available and MongoDB running at 127.0.0.1:27017, run:

```powershell
npm.cmd run verify:shopping
```

The command runs reference data validation, lint, backend and frontend tests, a production build and the headless Chrome workflow. It enables MongoDB integration tests automatically. Shopping and browser tests create temporary databases and clean them up on exit. A successful run ends with `PASS Phase 9 shopping list verification`.

| Phase | Automated checks |
|---|---|
| 9.1 | Authentication, account isolation, input validation and concurrent writes |
| 9.2 | List and item management, filters, progress, reload and failed updates |
| 9.3 | Recipe servings, ingredient selection, destination ownership and stale recipes |
| 9.4 | Day and week imports, year boundaries and changed plans |
| 9.5 | Pantry coverage, unit conversion, expired stock and stale quantities |
| 9.6 | Aliases, merged quantities, notes, incompatible units and capacity |
| 9.7 | Automatic grouping, manual categories, collapse controls and view persistence |
| 9.8 | Cancellation, partial writes, retry after consumption and pantry persistence after list deletion |
| 9.9 | CSV contents and escaping, print styles, filtered sharing and clipboard fallback |

Chrome emulates mobile widths and print media. Sharing and clipboard tests use simulated browser APIs. On a physical device, check the native share sheet and confirm the intended recipient and preview before sending. Check page breaks in print preview for long lists.
