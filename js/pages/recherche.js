"use strict";
(() => {
  const entries = [
    ["Accueil", "index.html", "accueil informatique"],
    ["Services", "services.html", "prestations dépannage installation optimisation réseaux web"],
    ["Dépannage", "services.html#assistance", "assistance réparation ordinateur pc"],
    ["Systèmes", "services.html#systemes", "installation windows linux"],
    ["Optimisation", "services.html#optimisation", "performance ordinateur"],
    ["Réseaux et périphériques", "services.html#reseaux", "wifi imprimante réseau"],
    ["Création web", "services.html#web", "site internet"],
    ["Contact", "contact.html", "question message email"],
    ["Demander une intervention", "reservation.html", "réservation rendez-vous formulaire"],
    ["Questions fréquentes", "faq.html", "faq aide suivi rendez-vous"],
    ["Espace client", "espace-client.html", "compte suivi demandes connexion"],
    ["Rendez-vous et prestations", "rendez-vous.html", "créneaux disponibilité réservation horaires"],
    ["Connexion", "connexion.html", "compte client authentification"],
    ["Gestion des rendez-vous", "gestion.html", "administration gestion créneaux prestations"]
  ];
  const input = document.getElementById("siteSearch");
  const results = document.getElementById("siteSearchResults");
  const count = document.getElementById("siteSearchCount");
  const normalize = s => s.toLocaleLowerCase("fr").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  function render() {
    const words = normalize(input.value).trim().split(/\s+/).filter(Boolean);
    const matches = entries.filter(([title, , keywords]) =>
      words.every(word => normalize(title + " " + keywords).includes(word)));
    results.replaceChildren();
    matches.forEach(([title, href]) => {
      const item = document.createElement("li");
      item.className = "search-result";
      const link = document.createElement("a");
      link.href = href;
      link.textContent = title + " →";
      const description = document.createElement("p");
      description.textContent = keywords;
      item.append(link, description);
      results.appendChild(item);
    });
    count.textContent = matches.length ? matches.length + " résultat(s)" : "Aucun résultat. Essayez un autre mot.";
  }
  document.getElementById("clearSearch").addEventListener("click", () => {
    input.value = "";
    render();
    input.focus();
  });
  input.addEventListener("input", render);
  render();
})();
