"use strict";
(() => {
  const list = document.getElementById("requestsList");
  if (!list) return;
  const section = list.closest(".requests-section");
  const controls = document.createElement("div");
  controls.className = "history-controls";
  controls.hidden = true;
  controls.innerHTML = `
    <label>Rechercher une intervention
      <input type="search" class="history-search" placeholder="Prestation, appareil ou référence">
    </label>
    <label>Statut
      <select class="history-status">
        <option value="all">Tous les statuts</option>
        <option value="pending">En attente</option>
        <option value="reviewing">En cours d'étude</option>
        <option value="accepted">Acceptée</option>
        <option value="completed">Terminée</option>
        <option value="cancelled">Annulée</option>
      </select>
    </label>
    <label>Ordre
      <select class="history-sort">
        <option value="new">Plus récentes</option>
        <option value="old">Plus anciennes</option>
      </select>
    </label>
    <button type="button" class="button button-secondary history-reset">Réinitialiser</button>
    <p class="history-count" role="status"></p>`;
  section.insertBefore(controls, list);
  const search = controls.querySelector(".history-search");
  const status = controls.querySelector(".history-status");
  const sort = controls.querySelector(".history-sort");
  const count = controls.querySelector(".history-count");
  const empty = document.createElement("p");
  empty.className = "history-empty";
  empty.textContent = "Aucune intervention ne correspond à ces filtres.";
  empty.hidden = true;
  list.after(empty);
  let cards = [];
  function render() {
    const term = search.value.trim().toLowerCase();
    let visible = 0;
    const ordered = [...cards].sort((a,b) => {
      const diff = (Date.parse(b.dataset.created) || 0) - (Date.parse(a.dataset.created) || 0);
      return sort.value === "new" ? diff : -diff;
    });
    ordered.forEach(card => {
      const match = (!term || card.dataset.search.includes(term)) &&
        (status.value === "all" || card.dataset.status === status.value);
      card.hidden = !match;
      if (match) visible++;
      list.appendChild(card);
    });
    count.textContent = visible + " intervention" + (visible !== 1 ? "s" : "") + " affichée" + (visible !== 1 ? "s" : "") + " sur " + cards.length;
    empty.hidden = visible > 0 || cards.length === 0;
  }
  // The dashboard loads asynchronously. Observe only new/removed cards, not reordering.
  let previous = [];
  const observer = new MutationObserver(() => {
    const next = Array.from(list.querySelectorAll(".request-card"));
    if (next.length === previous.length && next.every(card => previous.includes(card))) return;
    previous = next;
    cards = next;
    controls.hidden = cards.length === 0;
    render();
  });
  observer.observe(list, { childList: true });
  search.addEventListener("input", render);
  status.addEventListener("change", render);
  sort.addEventListener("change", render);
  controls.querySelector(".history-reset").addEventListener("click", () => {
    search.value = ""; status.value = "all"; sort.value = "new"; render();
  });
})();
