# Testing Nexora

Run `npm test` in the repo. If npm is unavailable, run `node tests/smoke-test.mjs` and `node tests/logic-test.mjs` separately. The smoke suite checks the app shell, catalog integrity, assets, and compatibility cases. The logic suite covers arithmetic, invalid input, order transitions, cancellation stock accounting, report filtering and CSV escaping, AI context, and service-worker fallback with simulated network failures.

Both suites passed before implementation and after the competition changes. This environment exposed Node but could not launch `npm.cmd`.

## Browser acceptance checks

- At approximately 390, 768, and 1440 pixels, check horizontal overflow, keyboard focus, category arrow keys, dialog escape and focus return, and the mobile navigation.
- Checkout with sample data. Try invalid email and blank name, unavailable stock, and an exceeded budget. Confirm the order appears exactly once.
- Move an order through each state. Confirm Completed and Cancelled cannot change. Cancel an active order and verify the inventory count returns. Open two tabs and confirm both reflect the saved order change.
- Filter the admin report and open the CSV and print preview. Check the totals and make sure personal details are absent from the report.
- Load the app online once, disable network, and visit Shop and `shop.html?cart=open`. Try checkout, then submit a question in the assistant and check for built-in help.

## Browser checks performed on November 27, 2026

- Shop displayed 24 cards with no horizontal document overflow at approximately 390, 768, and 1440 pixels.
- One demo order appeared in Order Center and moved to Cancelled. The browser showed an unavailable item disabled, blocked a $10 budget for the selected item, and reported an invalid email.
- Admin applied the CPU filter and triggered a CSV download. CSV escaping and formula protection were checked with Node.
- The assistant displayed built-in budget help when the local server rejected the Gemini request. With the server stopped, the cached Shop loaded and `shop.html?cart=open` opened the cart.
- Print preview, a complete offline checkout, installed mode, simultaneous checkout across browsers, a packaged Windows build, and a live Gemini reply remain unverified.
