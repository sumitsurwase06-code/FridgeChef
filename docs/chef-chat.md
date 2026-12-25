# AI chef chat

## Phase 11.10 verification and usage

Run **npm run verify:chef** from the project root with local MongoDB and Chrome available. This is the GitHub Actions check. It runs lint, database integration tests, frontend tests, the production build and browser workflows. The tests simulate Gemini. The recipe test covers pantry selection, shopping shortfalls, purchase transfer, stale previews, cooking recovery, diary logging, confirmed stock deductions and history.

Run **npm run verify:chef:live** separately to check the configured backend Gemini credentials and model. This uses up to two requests and can incur charges. It uses synthetic prompts and an invented pantry and profile. It does not open MongoDB or write account data. The first check looks for a relevant cooking answer. The second checks structured output, known restrictions, requested ingredients, servings, time limit and distinct steps. Failures exit nonzero. These checks sample model behavior and cannot certify allergen safety, nutrition accuracy or consistency. The live command is excluded from CI.

### Usage monitoring

Each generation emits a backend JSON log event named **chef.generation** with type, outcome, elapsed milliseconds, available HTTP status, input, output, thinking and total token counts. Prompt text, answers, keys and account identifiers are excluded. Missing counts can occur on failed requests. The SDK is limited to one attempt per request. A timeout or cancellation does not guarantee zero provider charges.

To estimate costs, set CHEF_INPUT_USD_PER_MILLION and CHEF_OUTPUT_USD_PER_MILLION in the backend environment for your model and restart. Both are optional. The estimate uses input tokens at the input rate and candidate plus thinking tokens at the output rate, divided by one million. Blank rates or missing input/output counts give null. Zero is an explicit rate. The estimate does not account for credits, tiers or caching discounts. Use provider billing for actual charges.

A 429 with RATE_LIMIT_EXCEEDED indicates the local account limit. AI_PROVIDER_RATE_LIMITED indicates provider quota or throttling. Check the provider account before retrying. A live 503 can indicate invalid credentials or an unavailable model. Check the backend configuration without printing credentials.

## Phase 11.9 conversation tools

**Regenerate** adds another answer and keeps earlier recipe references intact. **Edit & resend** puts the question in the composer. The assistant receives up to four exchanges ending with the selected one. Clear the reference to return to the latest context. Pantry and preferences are only reloaded when selected. Reply feedback is private to the account and can be removed by selecting the same thumb again.

In History, search titles, questions and answers or pin a conversation. Pinned chats appear first. In Saved Recipes > AI Chef recipes, mark favourites to move them to the top.

Choose Auto or a reply language. Dictation appears on browsers with speech recognition and requires microphone access. The browser may process audio through an external service. Review the transcript before sending. Recipe ingredients stay in English for matching.

Use the suggestions under the latest response to draft a follow-up or recipe variation. Review substitutions before cooking. Choose 1 to 20 servings on measured recipes to scale shopping and cooking quantities. Editable inputs refer to original amounts. Saved recipes and written instructions retain their original quantities. Check the adjusted ingredient list when cooking.

## Phase 11.8 inventory, nutrition and cooking history

New recipes include numeric quantities for the full recipe and use piece, g, kg, ml, l, cup, tbsp or tsp. Open **Review quantities** to adjust them. For older cards, straightforward amounts such as 250 g are prefilled. Enter missing quantities and units for ambiguous text before shopping or starting a measured session. These changes apply to the current card and session only. An unmeasured legacy session still supports guided steps.

Choose **Add to shopping list** for a preview. Select ingredients and use **Subtract pantry stock** to buy just the shortfall. The server resolves ingredient names from your saved recipe or conversation, checks compatible units and verifies the stock revision at import.

After Finish, review the proposed batches and select **Confirm deduction** to adjust stock. Log the portion eaten separately. Diary values use ingredient nutrition when available. If calories cannot be calculated, the diary labels the original AI estimate, which does not reflect edited quantities. Review it before logging.

Open **Explore Recipes > AI Chef history** to revisit completed sessions and receipts. Clearing history hides these rows without reversing pantry or diary changes. Sessions created before this feature do not gain measurements retroactively.

## Phase 11.7 guided cooking

Choose **Start cooking** on a generated card in chat or under **Saved Recipes > AI Chef recipes**. The server checks the signed-in user's current restrictions locally. No Gemini request is made. Verify ingredients and allergens yourself.

Use Next, Previous, timers, voice controls or Pause & exit. Return from the dashboard to continue. Timers continue during a session pause unless paused individually. Only one cooking session can be open per account. Finish or cancel it before starting another.

POST /api/v1/cooking-sessions accepts either chatId with zero-based index or savedRecipeId for generated recipes. It copies instructions, servings, notes and original ingredient amounts into the session so progress survives removal of the source. The optional measures array contains one quantity and unit per ingredient in source order. Catalog substitutions remain unavailable for AI sessions.

## Phase 11.6 generated recipes

In AI Chef, select **Generate recipe**, type a request and send it. Pantry and preference sharing remain optional. The card includes servings, total minutes, quantities, steps and estimated calories and macros per serving. Check ingredients and allergens independently. **Save recipe** keeps a private copy in **Saved Recipes ? AI Chef recipes**. Deleting a chat leaves saved copies intact. Removing a copy leaves the original chat intact. Saved copies can include personal details from generated text.

POST /api/v1/chef/conversations accepts an optional boolean generateRecipe. The server validates JSON before saving a turn. Invalid output returns 502. A detected ingredient conflict with opted-in preferences returns 422. POST /api/v1/chef/recipes accepts chatId and zero-based turn index. Repeated saves of the same turn return the same copy. GET lists ten recipes per page, newest first. DELETE /api/v1/chef/recipes/{id} removes a copy.

## Phase 11.5 dietary preferences

Check **Use my preferences** before sending a question to include your saved food settings and daily nutrition targets. The checkbox resets after success. Select it again for follow-ups to refresh settings. If neither record exists, the app keeps your draft and asks you to save settings or clear the option.

POST /api/v1/chef/conversations accepts an optional boolean usePreferences. The server reads only the signed-in user's diet, allergies, exclusions, cuisines, servings, cooking time, protein preference and daily targets. When combined with usePantry, the recipe restriction checker removes known conflicts from the selected batches before generation. If none remain, the request returns PANTRY_EMPTY. Ingredient matching and AI replies can miss allergens. Verify ingredients and labels independently.

The server sends this context to Gemini without storing a separate profile snapshot in chat. Saved answers may reveal preferences and may be included in follow-ups. Start a new chat to leave prior answers out of context.

## Phase 11.4 pantry recommendations

Choose **Cook from pantry** or check **Use my pantry** before sending a question. Review the prompt and include dietary needs. Recheck the option on follow-ups to refresh stock. Chat never deducts ingredients.

POST /api/v1/chef/conversations accepts an optional boolean usePantry. When true, the server loads up to 50 active, in-stock batches for the signed-in user, earliest expiry first and undated stock last. Expired batches are excluded. An empty selection returns HTTP 400 (PANTRY_EMPTY) before generation. Gemini receives names, quantities, units and expiry dates. The raw inventory is not saved in the chat, but saved replies and subsequent chat context can mention ingredients.

## Phase 11.3 saved conversations

Sign in and open **AI Chef** in the sidebar. Select a starter to edit its question or type your own. Press Enter to send, Shift + Enter for a new line, or use the send button. The conversation displays plain text and lets you copy individual answers.

Successful replies save automatically to your account. **New chat** starts fresh. Open **History** to continue, rename or permanently delete a chat. Drafts clear on reload. Stopping a response restores your draft, but the server may still save the answer. Check History before resending. Avoid private details.

The authenticated endpoint `/api/v1/chef/conversations` supports GET with a page number starting at 1 (20 summaries per page) and POST with a message. Include the returned conversation id and version for follow-ups. The server supplies the last four exchanges to Gemini. Each chat holds up to 100 exchanges. Reopen a stale conversation after HTTP 409 or start a new one if full. Append /{id} for GET, PATCH with a title of 1 to 80 characters, or DELETE.
 The assistant cannot see your pantry or dietary preferences automatically. Check ingredient labels and allergens yourself.

The frontend tests cover history limits, provider errors, retries, literal text rendering and cancellation. The Chrome workflow simulates replies and checks the mobile and desktop layouts.

## Phase 11.1 backend

Configure `GEMINI_API_KEY` in the backend environment and restart the backend. The service shares the existing optional `GEMINI_MODEL` and `AI_SCAN_TIMEOUT_MS` settings. Keep provider credentials out of frontend code and request payloads.

Send an authenticated JSON `POST /api/v1/chef/chat` with a bearer access token.

```json
{
  "message": "Can I use lime instead?",
  "history": [
    { "message": "How do I make a simple dressing?", "reply": "Whisk lemon juice with olive oil." }
  ]
}
```

For a first question, omit `history`. Provide at most four prior message and reply pairs in chronological order. Messages allow 1–2,000 characters and replies allow 1–6,000 after trimming. Other fields are rejected. Read the answer from `data.reply` and render it as untrusted plain text.

The backend sends the supplied text and chef instructions to Gemini. This legacy endpoint does not store conversations or automatically include account information, pantry contents or dietary preferences. Avoid sending private details. The assistant cannot change app records.

| HTTP status | Meaning |
|---|---|
| 400 | Invalid message or history |
| 401 / 403 | Authentication or account issue |
| 429 | Account limit or provider quota reached |
| 502 | Empty, blocked, partial or oversized answer |
| 503 | Missing credentials or unavailable service |
| 504 | Request deadline exceeded |

The application allows 30 validated requests per authenticated account per hour per server process, including failed generations. Counters reset on restart. Check `error.code` for the failure type. Avoid retrying automatically.

Run `npm.cmd --prefix backend test -- tests/chefChat.test.js` from the project root. The tests simulate Gemini and account lookup, so they do not validate a live API key or model availability.
