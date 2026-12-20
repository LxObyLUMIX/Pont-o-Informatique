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
  }

  function updateStats(requests) {
    $("#totalRequests").textContent = requests.length;

    $("#pendingRequests").textContent =
      requests.filter((r) => r.status === "pending").length;

    $("#reviewingRequests").textContent =
      requests.filter((r) => r.status === "reviewing").length;

    $("#completedRequests").textContent =
      requests.filter((r) => r.status === "completed").length;
  }

  function createCell(value) {
    const cell = document.createElement("td");
    cell.textContent = value || "Non renseigné";
    return cell;
  }

  function createStatusSelect(request) {
    const select = document.createElement("select");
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
      select.disabled = true;

      const { error } = await supabase
        .from("requests")
        .update({ status: select.value })
        .eq("id", request.id);

      if (error) {
        console.error("Erreur de mise à jour :", error);
        select.value = request.status;
        alert("Impossible de modifier le statut. Réessayez.");
      } else {
        request.status = select.value;
        await loadRequests();
      }

      select.disabled = false;
    });

    return select;
  }

  function createRequestRow(request) {
    const row = document.createElement("tr");

    const clientCell = document.createElement("td");
    const clientName = document.createElement("strong");
    clientName.textContent = request.contact_name;
    const clientEmail = document.createElement("p");
    clientEmail.textContent = request.contact_email;
    const clientPhone = document.createElement("p");
    clientPhone.textContent = request.contact_phone || "";
    clientCell.append(clientName, clientEmail, clientPhone);

    row.appendChild(clientCell);
    row.appendChild(createCell(request.service));
    row.appendChild(createCell(request.equipment));
    row.appendChild(createCell(request.preferred_date));

    row.appendChild(
      createCell(
        new Date(request.created_at).toLocaleDateString("fr-FR")
      )
    );

    const statusCell = document.createElement("td");
    statusCell.appendChild(createStatusSelect(request));
    row.appendChild(statusCell);

    return row;
  }

  async function loadRequests() {
    showMessage("Chargement des demandes...");

    const { data, error } = await supabase
      .from("requests")
      .select(
        "id, contact_name, contact_email, contact_phone, service, equipment, preferred_date, status, created_at"
      )
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Erreur de récupération :", error);
      showMessage("Impossible de récupérer les demandes.");
      return;
    }

    updateStats(data || []);
    tableBody.replaceChildren();

    if (!data || data.length === 0) {
      showMessage("Aucune demande enregistrée pour le moment.");
      updateStats([]);
      return;
    }

    data.forEach((request) => {
      tableBody.appendChild(createRequestRow(request));
    });

    message.hidden = true;
    tableWrapper.hidden = false;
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

  init();
})();
