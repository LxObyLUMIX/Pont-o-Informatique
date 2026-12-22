"use strict";

(() => {
  const supabase = window.pontoSupabase;

  if (!supabase) {
    console.error("Configuration Supabase introuvable.");
    return;
  }

  const $ = (selector) => document.querySelector(selector);

  const message = $("#adminMessage");
  const tableWrapper = $("#adminTableWrapper");
  const tableBody = $("#adminRequestsBody");
  const refreshButton = $("#refreshButton");
  const logoutButton = $("#logoutButton");
  const searchInput = $("#adminSearch");
  const statusFilter = $("#statusFilter");
  const emptyFilter = $("#adminEmptyFilter");
  const visibleCount = $("#visibleRequestCount");
  const lastUpdate = $("#adminLastUpdate");

  let allRequests = [];
  let isLoading = false;

  const statusLabels = {
    pending: "En attente",
    reviewing: "En cours d'étude",
    accepted: "Acceptée",
    completed: "Terminée",
    cancelled: "Annulée"
  };

  const statusOptions = [
    "pending",
    "reviewing",
    "accepted",
    "completed",
    "cancelled"
  ];

  function showMessage(text) {
    message.hidden = false;
    message.textContent = text;
    tableWrapper.hidden = true;
    emptyFilter.hidden = true;
  }

  function updateStats(requests) {
    $("#totalRequests").textContent = requests.length;

    $("#pendingRequests").textContent =
      requests.filter((request) => request.status === "pending").length;

    $("#reviewingRequests").textContent =
      requests.filter((request) =>
        ["reviewing", "accepted"].includes(request.status)
      ).length;

    $("#completedRequests").textContent =
      requests.filter((request) => request.status === "completed").length;
  }

  function formatDate(value) {
    if (!value) return "Non renseignée";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Non renseignée";
    }

    return date.toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
  }

  function createCell(value) {
    const cell = document.createElement("td");
    cell.textContent = value || "Non renseigné";
    return cell;
  }

  function createStatusSelect(request) {
    const select = document.createElement("select");

    select.className = "admin-status-select status-" + request.status;
    select.setAttribute(
      "aria-label",
      "Statut de la demande " + request.id
    );

    statusOptions.forEach((value) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = statusLabels[value];
      option.selected = request.status === value;
      select.appendChild(option);
    });

    select.addEventListener("change", async () => {
      const previousStatus = request.status;
      const newStatus = select.value;

      select.disabled = true;

      const { error } = await supabase
        .from("requests")
        .update({ status: newStatus })
        .eq("id", request.id);

      if (error) {
        console.error("Erreur de mise à jour :", error);
        select.value = previousStatus;
        select.className = "admin-status-select status-" + previousStatus;
        alert(error.code === "23505" || /créneau/i.test(error.message || "")
          ? "Ce créneau est déjà réservé ou indisponible. Actualisez les demandes et choisissez un autre créneau."
          : "Impossible de modifier le statut. Réessayez.");
        select.disabled = false;
        return;
      }

      request.status = newStatus;
      applyFilters();
      updateStats(allRequests);

      select.disabled = false;
    });

    return select;
  }

  function createRequestRow(request) {
    const row = document.createElement("tr");

    const clientCell = document.createElement("td");
    clientCell.className = "admin-client-cell";

    const clientName = document.createElement("strong");
    clientName.textContent = request.contact_name || "Client";

    const clientEmail = document.createElement("a");
    clientEmail.href = "mailto:" + encodeURIComponent(request.contact_email || "");
    clientEmail.textContent = request.contact_email || "E-mail non renseigné";

    const clientPhone = document.createElement("span");
    clientPhone.textContent = request.contact_phone || "Téléphone non renseigné";

    clientCell.append(clientName, clientEmail, clientPhone);

    row.appendChild(clientCell);
    row.appendChild(createCell(request.service));
    row.appendChild(createCell(request.equipment));
    row.appendChild(createCell(formatDate(request.preferred_date)));
    row.appendChild(createCell(formatDate(request.created_at)));

    const statusCell = document.createElement("td");
    statusCell.appendChild(createStatusSelect(request));
    row.appendChild(statusCell);

    return row;
  }

  function applyFilters() {
    const search = (searchInput.value || "").trim().toLowerCase();
    const selectedStatus = statusFilter.value;

    const filteredRequests = allRequests.filter((request) => {
      const searchableText = [
        request.contact_name,
        request.contact_email,
        request.contact_phone,
        request.service,
        request.equipment,
        request.preferred_date
      ].join(" ").toLowerCase();

      const matchesSearch = searchableText.includes(search);
      const matchesStatus =
        selectedStatus === "all" || request.status === selectedStatus;

      return matchesSearch && matchesStatus;
    });

    tableBody.replaceChildren();

    filteredRequests.forEach((request) => {
      tableBody.appendChild(createRequestRow(request));
    });

    visibleCount.textContent =
      filteredRequests.length + " demande(s)";

    const hasRequests = allRequests.length > 0;
    const hasResults = filteredRequests.length > 0;

    tableWrapper.hidden = !hasResults;
    emptyFilter.hidden = !hasRequests || hasResults;
    message.hidden = hasRequests;

    if (!hasRequests) {
      showMessage("Aucune demande enregistrée pour le moment.");
    }
  }

  async function loadRequests() {
    if (isLoading) return;

    isLoading = true;
    refreshButton.disabled = true;
    refreshButton.classList.add("is-loading");

    showMessage("Récupération des demandes...");

    const { data, error } = await supabase
      .from("requests")
      .select(
        "id, contact_name, contact_email, contact_phone, service, equipment, preferred_date, status, created_at"
      )
      .order("created_at", { ascending: false });

    isLoading = false;
    refreshButton.disabled = false;
    refreshButton.classList.remove("is-loading");

    if (error) {
      console.error("Erreur de récupération :", error);
      showMessage("Impossible de récupérer les demandes. Vérifiez votre connexion puis réessayez.");
      return;
    }

    allRequests = data || [];

    updateStats(allRequests);
    applyFilters();

    lastUpdate.textContent =
      "Dernière actualisation : " +
      new Date().toLocaleTimeString("fr-FR", {
        hour: "2-digit",
        minute: "2-digit"
      });
  }

  async function init() {
    const { data, error } = await supabase.auth.getUser();

    if (error || !data.user) {
      window.location.replace("connexion.html");
      return;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", data.user.id)
      .single();

    if (profileError || !profile) {
      showMessage("Impossible de vérifier les autorisations du compte.");
      return;
    }

    if (profile.role !== "admin") {
      window.location.replace("espace-client.html");
      return;
    }

    await loadRequests();
  }

  async function logout() {
    logoutButton.disabled = true;

    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error(error);
      logoutButton.disabled = false;
      alert("La déconnexion a échoué.");
      return;
    }

    window.location.replace("connexion.html");
  }

  refreshButton.addEventListener("click", loadRequests);
  logoutButton.addEventListener("click", logout);
  searchInput.addEventListener("input", applyFilters);
  statusFilter.addEventListener("change", applyFilters);

  init();
})();
