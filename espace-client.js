"use strict";

(() => {
  const supabase = window.pontoSupabase;

  if (!supabase) {
    console.error("Configuration Supabase introuvable.");
    return;
  }

  const $ = (selector) => document.querySelector(selector);

  const avatar = $("#profileAvatar");
  const name = $("#profileName");
  const email = $("#profileEmail");
  const requestsList = $("#requestsList");
  const logoutButton = $("#logoutButton");

  const statusLabels = {
    pending: "En attente",
    reviewing: "En cours d'étude",
    accepted: "Acceptée",
    completed: "Terminée",
    cancelled: "Annulée"
  };

  function showMessage(message) {
    requestsList.textContent = "";
    const paragraph = document.createElement("p");
    paragraph.className = "dashboard-message";
    paragraph.textContent = message;
    requestsList.appendChild(paragraph);
  }

  function createRequestCard(request) {
    const card = document.createElement("article");
    card.className = "request-card";

    const top = document.createElement("div");
    top.className = "request-top";

    const title = document.createElement("h3");
    title.textContent = request.service || "Demande d'intervention";

    const status = document.createElement("span");
    status.className = "request-status";
    status.textContent = statusLabels[request.status] || "Statut inconnu";

    top.append(title, status);

    const details = document.createElement("div");
    details.className = "request-details";

    const equipment = document.createElement("p");
    equipment.textContent =
      "Équipement : " + (request.equipment || "Non précisé");

    const date = document.createElement("p");
    date.textContent =
      "Date souhaitée : " + (request.preferred_date || "Non précisée");

    const created = document.createElement("p");
    created.textContent =
      "Demande envoyée le " +
      new Date(request.created_at).toLocaleDateString("fr-FR");

    details.append(equipment, date, created);
    card.append(top, details);

    return card;
  }

  async function loadRequests(user) {
    showMessage("Chargement de vos demandes...");

    const { data, error } = await supabase
      .from("requests")
      .select("id, service, equipment, preferred_date, status, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Erreur de chargement :", error);
      showMessage("Impossible de charger vos demandes. Réessayez plus tard.");
      return;
    }

    requestsList.textContent = "";

    if (!data || data.length === 0) {
      showMessage(
        "Vous n'avez pas encore de demande associée à votre compte. " +
        "Vous pourrez retrouver ici vos prochaines demandes."
      );
      return;
    }

    data.forEach((request) => {
      requestsList.appendChild(createRequestCard(request));
    });
  }

  async function init() {
    const { data, error } = await supabase.auth.getUser();

    if (error || !data.user) {
      window.location.replace("connexion.html");
      return;
    }

    const user = data.user;
    const metadata = user.user_metadata || {};

    name.textContent =
      metadata.full_name || metadata.name || "Client";

    email.textContent = user.email || "";

    if (avatar && metadata.avatar_url) {
      avatar.src = metadata.avatar_url;
    } else if (avatar && metadata.picture) {
      avatar.src = metadata.picture;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      showMessage("Impossible de vérifier votre profil.");
      return;
    }

    if (profile.role === "admin") {
      window.location.replace("administration.html");
      return;
    }

    await loadRequests(user);
  }

  async function logout() {
    logoutButton.disabled = true;

    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error(error);
      logoutButton.disabled = false;
      return;
    }

    window.location.replace("connexion.html");
  }

  if (logoutButton) {
    logoutButton.addEventListener("click", logout);
  }

  init();
})();
