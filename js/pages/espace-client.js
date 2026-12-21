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
  const greetingName = $("#greetingName");
  const email = $("#profileEmail");
  const requestsList = $("#requestsList");
  const requestsCounter = $("#requestsCounter");
  const logoutButton = $("#logoutButton");

  const statusLabels = {
    pending: "En attente",
    reviewing: "En cours d'étude",
    accepted: "Acceptée",
    completed: "Terminée",
    cancelled: "Annulée"
  };

  const statusClasses = {
    pending: "status-pending",
    reviewing: "status-reviewing",
    accepted: "status-accepted",
    completed: "status-completed",
    cancelled: "status-cancelled"
  };

  function showMessage(message, type = "info") {
    requestsList.textContent = "";

    const container = document.createElement("div");
    container.className = `dashboard-message message-${type}`;

    if (type === "loading") {
      const spinner = document.createElement("span");
      spinner.className = "loading-spinner";
      spinner.setAttribute("aria-hidden", "true");
      container.appendChild(spinner);
    } else if (type === "empty") {
      const icon = document.createElement("span");
      icon.className = "empty-icon";
      icon.textContent = "＋";
      icon.setAttribute("aria-hidden", "true");
      container.appendChild(icon);
    }

    const title = document.createElement("strong");
    title.textContent =
      type === "empty" ? "Aucune demande pour le moment" :
      type === "error" ? "Un problème est survenu" :
      type === "loading" ? "Chargement en cours" :
      "Information";

    const paragraph = document.createElement("p");
    paragraph.textContent = message;

    container.append(title, paragraph);

    if (type === "empty") {
      const link = document.createElement("a");
      link.className = "button button-primary";
      link.href = "reservation.html";
      link.textContent = "Faire ma première demande";
      container.appendChild(link);
    }

    requestsList.appendChild(container);
  }

  function formatDate(value) {
    if (!value) return "Non précisée";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Non précisée";
    }

    return new Intl.DateTimeFormat("fr-FR", {
      day: "numeric",
      month: "long",
      year: "numeric"
    }).format(date);
  }

  function createDetail(label, value) {
    const item = document.createElement("div");
    item.className = "request-detail";

    const detailLabel = document.createElement("span");
    detailLabel.textContent = label;

    const detailValue = document.createElement("strong");
    detailValue.textContent = value;

    item.append(detailLabel, detailValue);

    return item;
  }

  function createRequestCard(request, index) {
    const card = document.createElement("article");
    card.className = "request-card";
    card.dataset.status = request.status || "";
    card.dataset.created = request.created_at || "";
    card.dataset.search = [request.id, request.service, request.equipment].join(" ").toLowerCase();
    card.style.setProperty("--card-index", String(Math.min(index, 8)));

    const top = document.createElement("div");
    top.className = "request-top";

    const heading = document.createElement("div");
    heading.className = "request-heading";

    const reference = document.createElement("span");
    reference.className = "request-reference";
    reference.textContent = `DEMANDE N° ${String(request.id).toUpperCase()}`;

    const title = document.createElement("h3");
    title.textContent = request.service || "Demande d'intervention";

    heading.append(reference, title);

    const status = document.createElement("span");
    status.className =
      "request-status " + (statusClasses[request.status] || "status-unknown");

    const statusDot = document.createElement("span");
    statusDot.className = "status-dot";
    statusDot.setAttribute("aria-hidden", "true");

    const statusText = document.createElement("span");
    statusText.textContent = statusLabels[request.status] || "Statut inconnu";

    status.append(statusDot, statusText);
    top.append(heading, status);

    const divider = document.createElement("div");
    divider.className = "request-divider";

    const details = document.createElement("div");
    details.className = "request-details";

    details.append(
      createDetail("Équipement", request.equipment || "Non précisé"),
      createDetail("Date souhaitée", formatDate(request.preferred_date)),
      createDetail("Envoyée le", formatDate(request.created_at))
    );

    const footer = document.createElement("div");
    footer.className = "request-footer";

    const footerText = document.createElement("span");
    footerText.textContent = "Suivi de votre demande";

    const footerStatus = document.createElement("span");
    footerStatus.className = "request-footer-status";
    footerStatus.textContent = statusLabels[request.status] || "En attente de mise à jour";

    footer.append(footerText, footerStatus);

    card.append(top, divider, details, createTracking(request.status), footer);

    return card;
  }

  function createTracking(currentStatus) {
    const section = document.createElement("section");
    section.className = "intervention-tracking";
    section.setAttribute("aria-label", "Avancement de la demande");
    const title = document.createElement("h4");
    title.textContent = "Suivi de l’intervention";
    section.appendChild(title);
    if (currentStatus === "cancelled") {
      const message = document.createElement("p");
      message.textContent = "Cette demande a été annulée.";
      section.appendChild(message);
      return section;
    }
    const steps = [
      ["pending", "Demande reçue"],
      ["reviewing", "Étude de la demande"],
      ["accepted", "Demande acceptée"],
      ["completed", "Intervention terminée"]
    ];
    const current = steps.findIndex(([key]) => key === currentStatus);
    if (current < 0) {
      const message = document.createElement("p");
      message.textContent = "Avancement indisponible.";
      section.appendChild(message);
      return section;
    }
    const list = document.createElement("ol");
    list.className = "tracking-steps";
    steps.forEach(([, label], index) => {
      const item = document.createElement("li");
      item.className = index < current ? "is-done" : index === current ? "is-current" : "is-pending";
      if (index === current) item.setAttribute("aria-current", "step");
      const marker = document.createElement("span");
      marker.className = "tracking-marker";
      marker.setAttribute("aria-hidden", "true");
      marker.textContent = index < current ? "✓" : String(index + 1);
      const text = document.createElement("span");
      text.textContent = label + (index === current ? " — étape actuelle" : "");
      item.append(marker, text);
      list.appendChild(item);
    });
    section.appendChild(list);
    return section;
  }

  function updateStats(requests) {
    const total = requests.length;
    const pending = requests.filter((request) => request.status === "pending").length;
    const progress = requests.filter((request) =>
      ["reviewing", "accepted"].includes(request.status)
    ).length;
    const completed = requests.filter((request) => request.status === "completed").length;

    $("#statTotal").textContent = total;
    $("#statPending").textContent = pending;
    $("#statProgress").textContent = progress;
    $("#statCompleted").textContent = completed;

    requestsCounter.textContent =
      `${total} demande${total > 1 ? "s" : ""}`;
  }

  async function loadRequests(user) {
    showMessage("Nous récupérons vos demandes. Cela ne devrait prendre qu'un instant.", "loading");

    requestsList.setAttribute("aria-busy", "true");

    const { data, error } = await supabase
      .from("requests")
      .select("id, service, equipment, preferred_date, status, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    requestsList.setAttribute("aria-busy", "false");

    if (error) {
      console.error("Erreur de chargement :", error);

      requestsCounter.textContent = "Indisponible";

      updateStats([]);

      showMessage(
        "Impossible de charger vos demandes pour le moment. Veuillez réessayer un peu plus tard.",
        "error"
      );

      return;
    }

    const requests = Array.isArray(data) ? data : [];

    updateStats(requests);
    requestsList.textContent = "";

    if (requests.length === 0) {
      showMessage(
        "Lorsque vous effectuerez une demande d'intervention, elle apparaîtra ici. Vous pourrez alors suivre son évolution.",
        "empty"
      );
      return;
    }

    requests.forEach((request, index) => {
      requestsList.appendChild(createRequestCard(request, index));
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

    const displayName =
      metadata.full_name ||
      metadata.name ||
      (user.email ? user.email.split("@")[0] : "Client");

    name.textContent = displayName;
    greetingName.textContent = displayName.split(" ")[0] + " !";
    email.textContent = user.email || "";

    if (avatar) {
      const avatarUrl = metadata.avatar_url || metadata.picture;

      if (avatarUrl) {
        avatar.src = avatarUrl;
      }

      avatar.addEventListener("error", () => {
        avatar.src =
          "https://www.gravatar.com/avatar/00000000000000000000000000000000?d=mp";
      }, { once: true });
    }

    const year = $("#dashboardYear");

    if (year) {
      year.textContent = new Date().getFullYear();
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      console.error("Erreur de vérification du profil :", profileError);
      showMessage("Impossible de vérifier votre profil. Veuillez réessayer plus tard.", "error");
      return;
    }

    if (profile.role === "admin") {
      window.location.replace("administration.html");
      return;
    }

    await loadRequests(user);
  }

  async function logout() {
    if (!logoutButton) return;

    logoutButton.disabled = true;
    logoutButton.textContent = "Déconnexion...";

    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("Erreur de déconnexion :", error);
      logoutButton.disabled = false;
      logoutButton.textContent = "Déconnexion ↗";
      return;
    }

    window.location.replace("connexion.html");
  }

  if (logoutButton) {
    logoutButton.addEventListener("click", logout);
  }

  init();
})();
