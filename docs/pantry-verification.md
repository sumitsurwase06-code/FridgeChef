# Smart Pantry verification

Use the directory containing the root package.json. Install dependencies in the root, backend and frontend. The full suite needs local MongoDB at 127.0.0.1 on port 27017 and an installed Google Chrome browser. CI uses Node 22. The browser runner uses Playwright Core and Chrome's simulated camera.

## Local checks

Run in PowerShell with the backend environment configured as described in the README.

```powershell
npm.cmd run lint
$env:PANTRY_MONGO_TEST = '1'
try {
  npm.cmd test
} finally {
  Remove-Item Env:PANTRY_MONGO_TEST
}
npm.cmd run build
npm.cmd run test:pantry
```

Without PANTRY_MONGO_TEST, the normal test command skips the live pantry database suite. The browser command always uses MongoDB. The suites create separate databases with unique fridgechef_test_ and fridgechef_e2e_ prefixes and remove them in teardown. They do not use the development inventory.

The browser runner builds the frontend in memory with a relative API URL and serves the UI and Express API from a temporary loopback port. No development server or Gemini key is needed.

## Coverage

| Area | Expected behavior |
| --- | --- |
| Authentication | A guest reaches login. Signing back in restores the requested pantry filters. Account changes clear cached history. |
| Scanning | Only a nonempty review can be confirmed. Retrying a failed load restores the ingredient rows. A missing provider key allows manual entry. |
| Import | A corrected amount merges into a compatible batch. Unselected rows survive reload. Concurrent and repeated submissions do not add another copy. |
| Inventory | Stock changes respect the current version. Moving, filtering, sorting and pagination preserve ownership. |
| Waste | Recording waste deducts stock once. Consumption and deletion add no waste. Waste history survives batch deletion. |
| Dashboard | Counts cover all pages. Waste totals stay separated by unit. Calendar boundaries use Asia/Kolkata. |

## External checks

The browser test seeds a camera result awaiting review and separately uploads a simulated capture with Gemini disabled. For real-device acceptance, use a test account and a secure camera-capable origin. Capture a non-sensitive ingredient photo on a phone, check the recognized names and measurements, correct a row, import it, and reload the pantry. Verify that repeating the import cannot duplicate the row. Confirm permission denial offers another way to enter ingredients.
