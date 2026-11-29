(function () {
  "use strict";

  const systems = Array.isArray(window.NEXORA_PREBUILTS) ? window.NEXORA_PREBUILTS : [];
  const finderCore = window.NEXORA_PREBUILT_CORE;
  const form = document.getElementById("pc-finder-form");
  const results = document.getElementById("finder-results");
  const summary = document.getElementById("finder-summary");
  const resetButton = document.getElementById("finder-reset");
  if (!form || !results || !systems.length || !finderCore) return;

  const workloadQuestions = form.querySelectorAll("[data-finder-task]");
  const error = form.querySelector(".finder-error");

  function updateQuestions() {
    const tasks = selectedValues("task");
    workloadQuestions.forEach(function (question) {
      question.hidden = !tasks.includes(question.dataset.finderTask);
      question.disabled = question.hidden;
    });
    if (tasks.length) error.hidden = true;
  }

  form.addEventListener("change", function (event) {
    if (event.target.name === "task") updateQuestions();
  });
  updateQuestions();

  function money(value) {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
  }

  function selectedValues(name) {
    return Array.from(form.querySelectorAll('input[name="' + name + '"]:checked')).map(function (input) { return input.value; });
  }

  function card(result, index) {
    const system = result.system;
    const overBudget = system.price > Number(form.elements.budget.value);
    return `<article class="prebuilt-result ${index === 0 ? "best-match" : ""}">
      <div class="prebuilt-result-top"><span class="prebuilt-rank">${index === 0 ? "Best match" : "Alternative " + index}</span></div>
      <div class="prebuilt-tower" data-accent="${system.accent}" aria-hidden="true"><span></span><i></i><i></i><i></i></div>
      <h3>${system.name}</h3><p class="prebuilt-model">${system.model}</p>
      <strong class="prebuilt-price">${money(system.price)}</strong>
      <p class="prebuilt-budget-note ${overBudget ? "over" : ""}">${overBudget ? "Above your budget" : "Within budget"}</p>
      <dl><div><dt>CPU</dt><dd>${system.cpu}</dd></div><div><dt>GPU</dt><dd>${system.gpu}</dd></div><div><dt>Memory</dt><dd>${system.ram}</dd></div><div><dt>Storage</dt><dd>${system.storage}</dd></div></dl>
      ${result.reasons.length ? `<ul>${result.reasons.map(function (reason) { return `<li>${reason}</li>`; }).join("")}</ul>` : ""}
      <a class="button ${index === 0 ? "button-primary" : "button-secondary"}" href="shop.html">Shop PC parts →</a>
    </article>`;
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    const tasks = selectedValues("task");
    if (!tasks.length) {
      error.hidden = false;
      return;
    }
    error.hidden = true;
    const answers = {
      tasks: tasks,
      games: form.elements.games.value.trim(),
      coding: form.elements.coding.value,
      resolution: form.elements.resolution.value,
      priority: form.elements.priority.value,
      budget: Number(form.elements.budget.value)
    };
    const choices = finderCore.rankSystems(systems, answers, 3);
    summary.innerHTML = `<h2>Recommended PCs</h2><p>Budget up to ${money(answers.budget)}</p>`;
    results.innerHTML = choices.map(card).join("");
    document.getElementById("finder-output").hidden = false;
    document.getElementById("finder-output").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  resetButton.addEventListener("click", function () {
    form.reset();
    updateQuestions();
    error.hidden = true;
    document.getElementById("finder-output").hidden = true;
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  });
})();
