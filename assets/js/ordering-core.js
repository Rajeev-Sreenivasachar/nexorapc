(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.NEXORA_ORDER_CORE = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const ORDER_STATUSES = ["Received", "Preparing", "Ready", "Completed", "Cancelled"];
  const FULFILLMENT = ["Store pickup", "Local delivery"];

  function validQuantity(value, stock = 999) {
    return Number.isSafeInteger(value) && value > 0 && value <= Math.min(stock, 999);
  }

  function parseBudget(value) {
    const text = typeof value === "string" ? value.trim() : "";
    if (!text) return null;
    const amount = Number(text);
    return /^\d+(?:\.\d{1,2})?$/.test(text) && amount > 0 && amount <= 1000000 ? amount : NaN;
  }

  function allowedStatuses(status) {
    const next = { Received: "Preparing", Preparing: "Ready", Ready: "Completed" }[status];
    return next ? [status, next, "Cancelled"] : [status];
  }

  function cleanLines(items, stockFor) {
    const seen = new Set();
    if (!Array.isArray(items)) return [];
    return items.filter(function (item) {
      if (!item || typeof item.productId !== "string" || seen.has(item.productId)) return false;
      if (!validQuantity(item.quantity, stockFor(item.productId))) return false;
      seen.add(item.productId);
      return true;
    });
  }

  function cleanOrders(orders, productFor) {
    const seen = new Set();
    if (!Array.isArray(orders)) return [];
    return orders.filter(function (order) {
      if (!order || typeof order.id !== "string" || !order.id || seen.has(order.id)) return false;
      if (!isValidStatus(order.status) || !Number.isFinite(Date.parse(order.createdAt))) return false;
      if (!validateCustomer(order.customer).valid || !FULFILLMENT.includes(order.fulfillment)) return false;
      if (!Array.isArray(order.items) || !order.items.length) return false;
      const lines = cleanLines(order.items, function (id) { return productFor(id) ? 999 : 0; });
      if (lines.length !== order.items.length || !lines.every(function (item) { return hasPrice(item.unitPrice); })) return false;
      if (![order.subtotal, order.tax, order.total].every(hasPrice)) return false;
      seen.add(order.id);
      return true;
    });
  }

  function hasPrice(value) {
    return typeof value === "number" && Number.isFinite(value) && value >= 0;
  }

  function calculateTotals(items, taxRate, discountRate) {
    const saleRate = Math.min(1, Math.max(0, Number(discountRate) || 0));
    const normalized = (Array.isArray(items) ? items : []).map(function (item) {
      const unitPrice = item && item.product ? item.product.price : item && item.unitPrice;
      const quantity = item && validQuantity(item.quantity) ? item.quantity : 0;
      return Object.assign({}, item, {
        quantity: quantity,
        lineTotal: quantity && hasPrice(unitPrice) ? Math.round(unitPrice * quantity * 100) / 100 : null,
        discount: quantity && hasPrice(unitPrice) ? Math.round(unitPrice * saleRate * quantity * 100) / 100 : null
      });
    });
    const hasIncompletePricing = normalized.some(function (item) { return item.lineTotal === null; });
    const grossSubtotal = Math.round(normalized.reduce(function (total, item) { return total + (item.lineTotal || 0); }, 0) * 100) / 100;
    const discount = Math.round(normalized.reduce(function (total, item) { return total + (item.discount || 0); }, 0) * 100) / 100;
    const subtotal = Math.max(0, Math.round((grossSubtotal - discount) * 100) / 100);
    const tax = hasIncompletePricing ? null : Math.round(subtotal * Number(taxRate || 0) * 100) / 100;
    return {
      items: normalized,
      grossSubtotal: grossSubtotal,
      discount: discount,
      subtotal: subtotal,
      tax: tax,
      total: tax === null ? null : Math.round((subtotal + tax) * 100) / 100,
      hasIncompletePricing: hasIncompletePricing
    };
  }

  function validateCustomer(customer) {
    const name = String(customer && customer.name || "").trim();
    const email = String(customer && customer.email || "").trim();
    if (typeof customer?.name !== "string" || name.length < 2 || name.length > 60) return { valid: false, message: "Enter a name between 2 and 60 characters." };
    if (typeof customer.email !== "string" || email.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { valid: false, message: "Enter a valid email address." };
    return { valid: true, name: name, email: email };
  }

  function isValidStatus(status) {
    return ORDER_STATUSES.includes(status);
  }

  function committedQuantity(orders, productId) {
    return (Array.isArray(orders) ? orders : []).reduce(function (total, order) {
      if (!order || order.status === "Cancelled" || !Array.isArray(order.items)) return total;
      const item = order.items.find(function (entry) { return entry.productId === productId; });
      return total + (item && validQuantity(item.quantity) ? item.quantity : 0);
    }, 0);
  }

  function orderFingerprint(customer, items) {
    const contents = (Array.isArray(items) ? items : []).map(function (item) {
      return [item.productId || item.product && item.product.id, Number(item.quantity) || 0].join(":");
    }).sort().join("|");
    return [String(customer && customer.email || "").trim().toLowerCase(), contents].join("::");
  }

  function filterOrders(orders, query, status) {
    const needle = String(query || "").trim().toLowerCase();
    return (Array.isArray(orders) ? orders : []).filter(function (order) {
      const matchesStatus = !status || status === "all" || order.status === status;
      const searchable = [order.id, order.customer && order.customer.name, order.customer && order.customer.email].join(" ").toLowerCase();
      return matchesStatus && (!needle || searchable.includes(needle));
    });
  }

  function buildReport(orders, products, filters) {
    const matches = filterOrders(orders, filters.query, filters.status).filter(function (order) {
      const date = new Date(order.createdAt);
      const localDay = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
      return (!filters.from || localDay >= filters.from) && (!filters.to || localDay <= filters.to) &&
        (!filters.category || order.items.some(function (line) { return line.category === filters.category; }));
    });
    const sold = new Map();
    let completed = 0;
    let active = 0;
    matches.forEach(function (order) {
      if (order.status === "Cancelled") return;
      if (order.status !== "Completed") { active += order.total; return; }
      completed += order.total;
      order.items.forEach(function (line) {
        if (!filters.category || line.category === filters.category) {
          sold.set(line.productId, (sold.get(line.productId) || 0) + line.quantity);
        }
      });
    });
    const inventory = products.filter(function (product) { return !filters.category || product.category === filters.category; });
    const top = inventory.filter(function (product) { return sold.has(product.id); }).map(function (product) {
      return { name: product.name, quantity: sold.get(product.id) };
    }).sort(function (a, b) { return b.quantity - a.quantity || a.name.localeCompare(b.name); }).slice(0, 5);
    const low = inventory.map(function (product) {
      return { name: product.name, quantity: Math.max(0, product.inventory - committedQuantity(orders, product.id)) };
    }).filter(function (product) { return product.quantity <= 2; }).sort(function (a, b) {
      return a.quantity - b.quantity || a.name.localeCompare(b.name);
    });
    return { matches, completed: Math.round(completed * 100) / 100, active: Math.round(active * 100) / 100, top, low };
  }

  function csvRows(rows) {
    return rows.map(function (row) {
      return row.map(function (value) {
        let cell = String(value ?? "");
        if (typeof value !== "number" && /^(?:\s*[=+\-@＝＋－＠]|[\t\r\n])/.test(cell)) cell = "'" + cell;
        return '"' + cell.replaceAll('"', '""') + '"';
      }).join(",");
    }).join("\r\n");
  }

  function calculateStats(orders) {
    const list = Array.isArray(orders) ? orders : [];
    const active = list.filter(function (order) { return !["Completed", "Cancelled"].includes(order.status); }).length;
    const ready = list.filter(function (order) { return order.status === "Ready"; }).length;
    const revenue = Math.round(list.reduce(function (total, order) {
      return order.status !== "Cancelled" && hasPrice(order.total) ? total + order.total : total;
    }, 0) * 100) / 100;
    return { total: list.length, active: active, ready: ready, revenue: revenue };
  }

  return { ORDER_STATUSES, FULFILLMENT, validQuantity, parseBudget, allowedStatuses, cleanLines, cleanOrders, calculateTotals, validateCustomer, isValidStatus, committedQuantity, orderFingerprint, filterOrders, calculateStats, buildReport, csvRows, hasPrice };
});
