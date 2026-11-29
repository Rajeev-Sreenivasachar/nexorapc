import { readFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { runInNewContext } from "node:vm";
import { sanitizeCatalogContext, catalogPrompt } from "../api/chat-utils.js";

const root = resolve(import.meta.dirname, "..");
const failures = [];
function check(condition, message) { if (!condition) failures.push(message); }
function browserContext(files) {
  const context = { window: {} };
  context.window.window = context.window;
  files.forEach(function (file) { runInNewContext(readFileSync(join(root, file), "utf8"), context, { filename: file }); });
  return Object.assign(context, context.window);
}

const pricing = browserContext(["assets/js/products.js", "assets/js/pricing-data.js"]);
const products = pricing.NEXORA_PRODUCTS;
const priceAudit = JSON.parse(readFileSync(join(root, "data/price-audit.json"), "utf8"));
check(products.length === priceAudit.products.length, "Pricing audit does not cover the catalog.");
check(products.filter(function (product) { return product.priceStatus === "verified_reference"; }).length === priceAudit.verifiedPriceCount, "Verified price count differs from the audit.");
check(products.filter(function (product) { return product.priceStatus === "estimated_reference"; }).length === priceAudit.estimatedPriceCount, "Estimated price count differs from the audit.");
check(products.every(function (product) { return Number.isFinite(product.price) && product.price > 0; }), "Every catalog product needs a usable positive reference price.");
const auditIds = new Set(priceAudit.products.map(function (record) { return record.id; }));
check(priceAudit.totalProducts === products.length && auditIds.size === products.length && products.every(function (product) { return auditIds.has(product.id); }), "Price audit product IDs do not match the catalog.");
check(priceAudit.products.every(function (record) { return /^\d{4}-\d{2}-\d{2}$/.test(record.checkedDate) && Number.isFinite(Date.parse(record.checkedDate)); }), "Every audit record needs a valid check date.");
check(priceAudit.products.filter(function (record) { return record.status === "verified_reference"; }).every(function (record) {
  return Number.isFinite(record.priceUSD) && record.priceUSD > 0 && /^https:\/\//.test(record.listingUrl);
}), "Every displayed price needs a positive amount and public listing URL.");
check(products.find(function (product) { return product.id === "NX-0001"; }).price === 137.95, "Ryzen 5 5600 Amazon reference price is incorrect.");
check(products.find(function (product) { return product.id === "NX-0005"; }).price === 341, "Ryzen 7 9700X Best Buy reference price is incorrect.");
check(products.find(function (product) { return product.id === "NX-0007"; }).price === 479, "Ryzen 7 9800X3D reference price is incorrect.");
check(products.find(function (product) { return product.name.includes("Ryzen 9 5900X"); }).price === 239, "Ryzen 9 5900X estimate is incorrect.");
check(products.find(function (product) { return product.name.includes("Ryzen 9 5900X"); }).priceStatus === "estimated_reference", "Ryzen 9 5900X must be labeled as estimated.");

const cores = browserContext(["assets/js/ordering-core.js", "assets/js/catalog-core.js"]);
const orderCore = cores.NEXORA_ORDER_CORE;
check([0, -1, 1.5, "2", Infinity, 3].every(function (quantity) { return !orderCore.validQuantity(quantity, 2); }), "Invalid or excessive quantities were accepted.");
check(orderCore.parseBudget("") === null && orderCore.parseBudget("12.34") === 12.34 && ["0", "-1", "1e2", "2.001", "1000001"].every(function (value) { return Number.isNaN(orderCore.parseBudget(value)); }), "Budget boundaries are incorrect.");
check(orderCore.cleanLines([null, { productId: "X", quantity: 4 }, { productId: "X", quantity: 2 }, { productId: "X", quantity: 1 }], () => 2).length === 1, "Malformed or duplicate stored lines were accepted.");
check(orderCore.allowedStatuses("Cancelled").length === 1 && orderCore.allowedStatuses("Completed").length === 1 && !orderCore.allowedStatuses("Received").includes("Ready"), "Order transition rules permit invalid changes.");
const reportProduct = { id: "X", name: "=1+1", category: "CPU", inventory: 4 };
const reportOrder = { id: "O1", createdAt: "2026-11-27T12:00:00", status: "Completed", total: 10, items: [{ productId: "X", category: "CPU", quantity: 2 }] };
const report = orderCore.buildReport([reportOrder, { ...reportOrder, id: "O2", status: "Cancelled" }], [reportProduct], { status: "all", from: "2026-11-27", to: "2026-11-27", category: "CPU" });
check(report.completed === 10 && report.active === 0 && report.top[0]?.quantity === 2 && report.low[0]?.quantity === 2, "Report totals, top sellers, or cancellation stock restoration are wrong.");
check(orderCore.buildReport([reportOrder], [reportProduct], { from: "2026-11-28" }).matches.length === 0, "Report date filter did not exclude an earlier order.");
check(orderCore.csvRows([[reportProduct.name, 'a,"b"', 2]]) === '"\'=1+1","a,""b""","2"', "CSV formula protection or escaping failed.");
check(orderCore.cleanOrders([null, reportOrder], () => reportProduct).length === 0, "Corrupt historical orders were accepted.");
const catalogCore = cores.NEXORA_CATALOG_CORE;
const pricedTotals = orderCore.calculateTotals([{ product: { price: 100 }, quantity: 2 }], 0.075);
check(pricedTotals.subtotal === 200 && pricedTotals.tax === 15 && pricedTotals.total === 215, "Order totals are incorrect.");
const saleTotals = orderCore.calculateTotals([{ product: { price: 100 }, quantity: 2 }], 0.075, 0.15);
check(saleTotals.grossSubtotal === 200 && saleTotals.discount === 30 && saleTotals.subtotal === 170 && saleTotals.total === 182.75, "Black Friday per-item discount is incorrect.");
const incompleteTotals = orderCore.calculateTotals([{ product: { price: null }, quantity: 1 }], 0.075);
check(incompleteTotals.hasIncompletePricing && incompleteTotals.total === null, "Unverified prices must make the order total incomplete.");
check(!orderCore.validateCustomer({ name: "A", email: "bad" }).valid, "Invalid checkout data was accepted.");
check(orderCore.validateCustomer({ name: "Alex Lee", email: "alex@example.com" }).valid, "Valid checkout data was rejected.");
const orderSet = [{ status: "Preparing", items: [{ productId: "P1", quantity: 2 }] }, { status: "Cancelled", items: [{ productId: "P1", quantity: 5 }] }];
check(orderCore.committedQuantity(orderSet, "P1") === 2, "Cancelled orders should restore inventory while active orders reserve it.");
check(orderCore.filterOrders([{ id: "NXO-1", status: "Ready", customer: { name: "Alex", email: "a@b.com" } }], "alex", "Ready").length === 1, "Admin order search or status filtering failed.");
check(orderCore.calculateStats([{ status: "Ready", total: 50 }, { status: "Cancelled", total: 90 }]).revenue === 50, "Admin revenue should exclude cancelled orders.");
const sorted = catalogCore.filterAndSort([{ name: "Unpriced", price: null, brand: "A", category: "CPU", tier: "Budget" }, { name: "Priced", price: 10, brand: "A", category: "CPU", tier: "Budget" }], { sort: "price-asc" });
check(sorted[0].name === "Priced", "Unpriced products should sort after verified prices.");

const cleanContext = sanitizeCatalogContext([{ id: "NX-1", name: "Part", price: 25, inventory: 4, technicalSpecs: { socket: "AM5", evidence: [{ secret: true }] } }]);
check(cleanContext.length === 1 && cleanContext[0].technicalSpecs.socket === "AM5" && !cleanContext[0].technicalSpecs.evidence, "AI catalog context sanitizer failed.");
check(catalogPrompt(cleanContext).includes("NX-1"), "AI catalog prompt omitted the supplied product.");

const finder = browserContext(["assets/js/prebuilt-data.js", "assets/js/prebuilt-core.js"]);
check(finder.NEXORA_PREBUILTS.length === 7, "PC Finder should contain seven researched prebuilt listings.");
check(finder.NEXORA_PREBUILTS.every(function (system) { return system.pricingNote === "Estimated complete-system price" && !system.sourceUrl && !system.source; }), "PC Finder results should stay inside Nexora instead of linking to a retailer.");
check(finder.NEXORA_PREBUILTS.find(function (system) { return system.id === "PB-002"; }).price === 1199.99, "iBUYPOWER Slate current reference price is incorrect.");
check(finder.NEXORA_PREBUILTS.find(function (system) { return system.id === "PB-007"; }).price === 3299.99, "ASUS ROG G700 current reference price is incorrect.");
const finderAnswers = { tasks: ["gaming", "coding"], games: "Cyberpunk 2077", coding: "heavy", resolution: "1440p", priority: "performance", budget: 2200 };
const recommendations = finder.NEXORA_PREBUILT_CORE.rankSystems(finder.NEXORA_PREBUILTS, finderAnswers, 3);
check(recommendations.length === 3 && recommendations.every(function (entry) { return entry.system.price <= 2200; }), "PC Finder did not return three in-budget recommendations.");
check(recommendations[0].system.gaming >= 4 && recommendations[0].system.coding >= 4, "PC Finder ignored the heavy gaming and coding profile.");

const codingOnly = { ...finderAnswers, tasks: ["coding"] };
const scoreFinder = finder.NEXORA_PREBUILT_CORE.scoreSystem;
const testSystem = finder.NEXORA_PREBUILTS[0];
check(scoreFinder(testSystem, codingOnly).score === scoreFinder({ ...testSystem, gaming: 0 }, codingOnly).score, "PC Finder should ignore gaming performance for a coding-only profile.");

const workerEvents = {};
const shell = new Map();
let available = true;
runInNewContext(readFileSync(join(root, "service-worker.js"), "utf8"), {
  self: { location: { origin: "https://nexora.test" }, addEventListener: (name, listener) => { workerEvents[name] = listener; } },
  URL,
  Request: class { constructor(url) { this.url = url; } },
  Response,
  caches: { open: async () => ({
    addAll: async (requests) => { requests.forEach(({ url }) => shell.set(url, url)); },
    match: async (request) => shell.get(request.url ?? request),
    put: async (key, value) => shell.set(key.url ?? key, value)
  }) },
  fetch: async () => available ? { status: 503 } : Promise.reject(new Error("offline"))
});
let workerResult;
workerEvents.install({ waitUntil: (promise) => { workerResult = promise; } });
await workerResult;
function workerFetch(url, method = "GET") {
  let response;
  workerEvents.fetch({ request: { url: "https://nexora.test" + url, method, mode: "navigate" }, respondWith: (value) => { response = value; } });
  return response;
}
check(await workerFetch("/shop.html?cart=open") === "/shop.html", "A server error should fall back to the matching cached page.");
available = false;
check(await workerFetch("/prebuilt.html") === "/prebuilt.html", "Offline navigation should load the matching cached page.");
check(await workerFetch("/credits.html") === "/credits.html", "Credits should open from the cached app footer offline.");
check(workerFetch("/api/chat", "POST") === undefined, "Assistant requests must bypass the service worker.");

if (failures.length) {
  console.error("Logic test failed:\n- " + failures.join("\n- "));
  process.exit(1);
}
console.log("Logic test passed: pricing, catalog filters, checkout totals, inventory, admin orders, and AI context are working.");
