"use strict";

(() => {
  // Index des pages publiques et des rubriques de services.
  const entries = [
    ["Accueil", "index.html", "accueil informatique assistance prestations", "Découvrir Pont'o'Informatique."],
    ["Services", "services.html", "prestations informatique dépannage installation", "Découvrir les prestations informatiques."],
    ["Dépannage", "services.html#assistance", "assistance réparation ordinateur pc panne problème", "Assistance et dépannage informatique."],
    ["Systèmes", "services.html#systemes", "installation windows linux système", "Installation et accompagnement des systèmes."],
    ["Optimisation", "services.html#optimisation", "performance ordinateur lenteur accélérer", "Optimisation des performances."],
    ["Données et sauvegardes", "services.html#donnees", "données sauvegarde récupération fichiers", "Gestion et sauvegarde des données."],
    ["Réseaux et périphériques", "services.html#reseaux", "wifi réseau imprimante connexion périphérique", "Assistance réseau et périphériques."],
    ["Création web", "services.html#web", "site internet création web", "Découvrir les prestations web."],
    ["Avis", "avis.html", "témoignages clients avis", "Consulter les avis."],
    ["Contact", "contact.html", "question message email formulaire coordonnées", "Contacter Pont'o'Informatique."],
    ["Demander une intervention", "reservation.html", "réservation rendez-vous formulaire intervention", "Accéder au formulaire de demande."],
    ["Questions fréquentes", "faq.html", "faq aide questions réponses", "Consulter les questions fréquentes."]
  ];

  const input = document.getElementById("siteSearch");
  const results = document.getElementById("siteSearchResults");
  const count = document.getElementById("siteSearchCount");
  const clear = document.getElementById("clearSearch");
  if (!input || !results || !count || !clear) return;

  const normalize = value => value.toLocaleLowerCase("fr")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ").trim();

  function render() {
    const query = normalize(input.value);
    const words = query.split(/\s+/).filter(Boolean);
    const matches = entries.map((entry, index) => {
      const [title, , keywords, description] = entry;
      const name = normalize(title);
      const searchable = normalize(title + " " + keywords + " " + description);
      const matchesAll = words.every(word => searchable.includes(word));
      const score = (name === query ? 100 : 0) +
        (name.includes(query) ? 20 : 0) +
        words.filter(word => name.includes(word)).length * 5;
      return { entry, index, matchesAll, score };
    }).filter(item => item.matchesAll)
      .sort((a, b) => b.score - a.score || a.index - b.index);

    results.replaceChildren();
    for (const { entry } of matches) {
      const [title, href, , description] = entry;
      const item = document.createElement("li");
      item.className = "search-result";
      const link = document.createElement("a");
      link.href = href;
      link.textContent = title + " →";
      const detail = document.createElement("p");
      detail.textContent = description;
      item.append(link, detail);
      results.append(item);
    }
    count.textContent = !query ? "Suggestions de pages et de services." :
      matches.length ? matches.length + (matches.length === 1 ? " résultat." : " résultats.") :
      "Aucun résultat. Essayez un autre mot-clé.";
    clear.disabled = !input.value;
  }

  const initialQuery = new URLSearchParams(window.location.search).get("q");
  if (initialQuery) input.value = initialQuery;
  input.addEventListener("input", render);
  clear.addEventListener("click", () => {
    input.value = "";
    render();
    input.focus();
  });
  input.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      event.preventDefault();
      render();
    }
  });
  render();
})();
