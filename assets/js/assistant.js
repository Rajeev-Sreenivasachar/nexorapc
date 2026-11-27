(function () {
  "use strict";

  const HISTORY_KEY = "nexora_ai_history_v3";
  const wrapper = document.createElement("div");
  wrapper.className = "ai-root";

  wrapper.innerHTML = `
    <button class="ai-launcher" id="ai-launcher" type="button" aria-label="Open Nexora AI assistant" aria-controls="ai-panel" aria-expanded="false">
      <span aria-hidden="true">N</span><strong>Free AI</strong>
    </button>
    <section class="ai-panel" id="ai-panel" role="dialog" aria-modal="false" aria-label="Nexora AI assistant" hidden>
      <header class="ai-panel-header">
        <div><span class="ai-status-dot" aria-hidden="true"></span><strong>Nexora AI</strong><small>Free PC hardware guidance</small></div>
        <button type="button" id="ai-close" aria-label="Close AI assistant">×</button>
      </header>
      <div class="ai-quick-prompts" aria-label="Suggested questions">
        <button type="button" data-ai-prompt="Help me plan a gaming PC around my budget.">Plan a build</button>
        <button type="button" data-ai-prompt="Explain the difference between a CPU and a GPU.">Explain hardware</button>
        <button type="button" data-ai-prompt="What should I verify for PC part compatibility?">Check compatibility</button>
      </div>
      <div class="ai-log" id="ai-log" aria-live="polite" aria-relevant="additions"></div>
      <form class="ai-form" id="ai-form">
        <label class="sr-only" for="ai-input">Ask Nexora AI a PC question</label>
        <textarea id="ai-input" maxlength="1200" rows="2" required placeholder="Ask about parts, builds, or compatibility…"></textarea>
        <button class="button button-primary" id="ai-submit" type="submit">Send</button>
      </form>
      <div class="ai-disclaimer" id="ai-status">AI can be wrong. Verify important hardware details before buying.</div>
    </section>`;

  document.body.appendChild(wrapper);

  const launcher = document.getElementById("ai-launcher");
  const panel = document.getElementById("ai-panel");
  const closeButton = document.getElementById("ai-close");
  const form = document.getElementById("ai-form");
  const input = document.getElementById("ai-input");
  const submit = document.getElementById("ai-submit");
  const log = document.getElementById("ai-log");
  const status = document.getElementById("ai-status");
  let closeTimer = 0;

  function offlineHelp(message) {
    if (/order|pickup|delivery|cancel/i.test(message)) return "Open Shop → Order center to review a saved order, download its receipt, or cancel an active order. Demo orders are stored in this browser.";
    if (/budget|price|cost|cart/i.test(message)) return "Add parts in Shop and open Cart to see the discount, demo tax, and total. Enter a budget to check the total before checkout.";
    if (/cpu.*gpu|gpu.*cpu/i.test(message)) return "The CPU handles general instructions. The GPU handles graphics and other parallel workloads.";
    return "Open Cart to run Nexora’s compatibility checklist. Check the CPU socket, memory type, case clearance, cooler fit, and power supply capacity. Missing specifications need manual review.";
  }

  function catalogContextFor(message) {
    const products = Array.isArray(window.NEXORA_PRODUCTS) ? window.NEXORA_PRODUCTS : [];
    const compatibility = window.NEXORA_COMPATIBILITY;
    const words = message.toLowerCase().split(/[^a-z0-9]+/).filter(function (word) { return word.length > 2; });
    const budgetMatch = message.replace(/,/g, "").match(/(?:\$|budget(?:\s+of|\s+is|\s+around)?\s*)\s*(\d{2,5})/i);
    const budget = budgetMatch ? Number(budgetMatch[1]) : null;
    return products.map(function (product) {
      const text = [product.name, product.brand, product.category, product.tier].join(" ").toLowerCase();
      let score = words.reduce(function (total, word) { return total + (text.includes(word) ? 3 : 0); }, 0);
      if (product.priceStatus === "verified_reference") score += 2;
      if (budget !== null && typeof product.price === "number" && product.price <= budget) score += 2;
      return { product: product, score: score };
    }).sort(function (a, b) { return b.score - a.score || (a.product.name.localeCompare(b.product.name)); }).slice(0, 18).map(function (entry) {
      const product = entry.product;
      return {
        id: product.id, name: product.name, brand: product.brand, category: product.category,
        price: product.price, priceStatus: product.priceStatus, priceSource: product.priceSource,
        lastPriceChecked: product.lastPriceChecked, inventory: Number(product.inventory || 0),
        retailAvailability: product.retailAvailability,
        technicalSpecs: compatibility ? compatibility.specsFor(product) : product.technicalSpecs || {}
      };
    });
  }

  function readHistory() {
    try {
      const value = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
      if (!Array.isArray(value)) return [];
      return value.filter(function (item) {
        return item && ["user", "assistant"].includes(item.role) && typeof item.text === "string";
      }).slice(-10);
    } catch (error) {
      return [];
    }
  }

  function saveHistory(history) {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(-10))); } catch (error) { /* Storage is optional. */ }
  }

  let history = readHistory();

  function appendMessage(role, text, save) {
    const message = document.createElement("div");
    message.className = "ai-message " + role;

    const label = document.createElement("span");
    label.textContent = role === "user" ? "You" : "Nexora";

    const copy = document.createElement("p");
    copy.textContent = text;

    message.append(label, copy);
    log.appendChild(message);
    log.scrollTop = log.scrollHeight;

    if (save) {
      history.push({ role: role, text: text.slice(0, 5000) });
      history = history.slice(-10);
      saveHistory(history);
    }
  }

  if (history.length) {
    history.forEach(function (item) { appendMessage(item.role, item.text, false); });
  } else {
    appendMessage("assistant", "Ask me about PC parts, build planning, or compatibility. I’ll point out details that still need manufacturer verification.", false);
  }

  function openPanel() {
    window.clearTimeout(closeTimer);
    panel.hidden = false;
    launcher.setAttribute("aria-expanded", "true");
    window.setTimeout(function () {
      panel.classList.add("open");
      input.focus();
    }, 10);
  }

  function closePanel() {
    if (panel.hidden) return;
    panel.classList.remove("open");
    launcher.setAttribute("aria-expanded", "false");
    closeTimer = window.setTimeout(function () {
      panel.hidden = true;
      launcher.focus();
    }, 180);
  }

  launcher.addEventListener("click", function () {
    if (panel.hidden) openPanel(); else closePanel();
  });
  closeButton.addEventListener("click", closePanel);
  document.querySelectorAll("[data-ai-prompt]").forEach(function (button) {
    button.addEventListener("click", function () {
      input.value = button.dataset.aiPrompt;
      input.focus();
    });
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && !panel.hidden) closePanel();
  });

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    const message = input.value.trim();
    if (!message) return;

    const priorHistory = history.slice(-8);
    appendMessage("user", message, true);
    input.value = "";
    input.disabled = true;
    submit.disabled = true;
    log.setAttribute("aria-busy", "true");
    status.textContent = "Nexora is thinking…";

    const controller = new AbortController();
    const timeout = window.setTimeout(function () { controller.abort(); }, 22000);

    try {
      if (!navigator.onLine) throw new Error("Offline");
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: message, history: priorHistory, catalogContext: catalogContextFor(message) }),
        signal: controller.signal
      });
      const data = await response.json().catch(function () { return {}; });
      if (!response.ok || !data.reply) throw new Error(data.error || "Assistant request failed");
      appendMessage("assistant", data.reply, true);
      status.textContent = "Verify important prices, availability, and compatibility details.";
    } catch {
      appendMessage("assistant", "Built-in help: " + offlineHelp(message), false);
      status.textContent = "Gemini is unavailable. Showing local help.";
    } finally {
      window.clearTimeout(timeout);
      input.disabled = false;
      submit.disabled = false;
      log.removeAttribute("aria-busy");
      input.focus();
    }
  });
})();
