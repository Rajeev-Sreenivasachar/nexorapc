# Nexora FBLA guide

Nexora models a local PC parts shop. Customers browse, check a build and budget, choose pickup or delivery, and review a saved demo order. The shop uses statuses and inventory summaries to organize fulfillment and spot low stock.

## Demo sequence

1. Open Shop and filter to a category. Add an available item and show that inventory limits the quantity.
2. Open Cart, set a budget below the total, and show that checkout is blocked. Raise the budget, use sample contact details, and place a demo order.
3. Open Orders, review the receipt, and cancel an active order to show inventory restoration. Make a second order and move it through Preparing, Ready, and Completed in Admin.
4. Filter the report by date and category and export it. Show how completed orders differ from active orders.
5. Disable the network after the app shell is installed and reload Shop. Open the assistant and ask a budget or compatibility question to demonstrate built-in help.

## Evidence for judging

This is a project evidence map. Confirm the current rating-sheet rows and presentation rules with the adviser using the [national event page](https://www.fbla.org/competitive-events/introduction-to-programming/).

| Area | Evidence and source |
| --- | --- |
| Addresses the topic | Catalog, cart, totals, checkout, history, and business reports in `shop.html` and `assets/js/ordering.js` |
| Readability and modular code | UI logic in `ordering.js`, validation and calculations in `ordering-core.js`, hardware checks in `compatibility.js` |
| Variables, arrays, loops, functions, and decisions | Catalog arrays are filtered and sorted by `catalog-core.js`; cart lines are mapped to totals and orders are filtered and aggregated in `ordering-core.js` |
| Instructions, navigation, and help | Home and Shop entry points, shared links in `main.js`, accessible controls in `accessibility.js`, and online/local answers in `assistant.js` |
| Input validation and realistic exceptions | Quantity, customer and budget validation in `ordering-core.js`; stock and budget enforcement in `ordering.js`; missing specs and incompatible parts in `compatibility.js` |
| Reports and outputs | Date, category and status filters, completed and active values, top sellers, low stock, print, and protected CSV in `ordering-core.js` and `ordering.js` |
| Storage and data flow | Catalog and research overlays feed the shop. `ordering.js` validates cart, budget, and order records from localStorage. Saved active and completed orders reduce available demo stock. `service-worker.js` caches the app shell. |
| Presentation and questions | The team should explain its business scenario, walk through its own code and test cases, and identify contributions and limitations using the README, credits and development log. Adjudication depends on the team's presentation. |

The team should verify the current AI-assistance rules and disclosure format before submission. Each team member should be able to explain and demonstrate their actual work.
