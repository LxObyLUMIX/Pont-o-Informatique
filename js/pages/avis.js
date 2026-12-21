"use strict";

(() => {
  const supabase = window.pontoSupabase;

  if (!supabase) {
    console.error("Configuration Supabase introuvable.");
    return;
  }

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const state = {
    type: "service",
    user: null,
    profileMap: new Map(),
    requests: [],
    reviews: [],
    replies: [],
    votes: new Map(),
    loading: false
  };

  const elements = {
    tabs: $$(".reviews-tab"),
    list: $("#reviewsList"),
    heading: $("#reviewsHeading"),
    average: $("#averageRating"),
    stars: $("#averageStars"),
    count: $("#reviewCount"),
    sort: $("#reviewsSort"),
    form: $("#reviewForm"),
    authNotice: $("#reviewAuthNotice"),
    alreadyPosted: $("#reviewAlreadyPosted"),
    requestField: $("#requestField"),
    request: $("#reviewRequest"),
    rating: $("#reviewRating"),
    comment: $("#reviewComment"),
    formMessage: $("#reviewFormMessage"),
    formHeading: $("#formHeading"),
    formDescription: $("#formDescription"),
    panel: $("#panel-reviews")
  };

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);
  }

  function formatDate(value) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    return new Intl.DateTimeFormat("fr-FR", {
      dateStyle: "long"
    }).format(date);
  }

  function stars(value) {
    const rating = Math.max(0, Math.min(5, Number(value) || 0));
    return "★".repeat(rating) + "☆".repeat(5 - rating);
  }

  function getProfile(userId) {
    return state.profileMap.get(userId) || {
      full_name: "Membre",
      avatar_url: "",
      role: "client",
      is_verified: false
    };
  }

  function displayName(userId) {
    return getProfile(userId).full_name || "Membre";
  }

  function isAdmin() {
    return Boolean(
      state.user &&
      getProfile(state.user.id).role === "admin"
    );
  }

  function badges(userId) {
    const profile = getProfile(userId);
    let output = "";

    if (profile.is_verified) {
      output += '<span class="review-badge review-badge-verified" title="Client vérifié">✓ Vérifié</span>';
    }

    if (profile.role === "admin") {
      output += '<span class="review-badge review-badge-admin">ADMIN</span>';
    }

    return output;
  }

  function avatar(userId) {
    const profile = getProfile(userId);
    const name = displayName(userId);
    const initial = escapeHTML(name.trim().charAt(0).toUpperCase() || "M");

    if (profile.avatar_url) {
      return `<img class="review-avatar" src="${escapeHTML(profile.avatar_url)}" alt="" loading="lazy">`;
    }

    return `<span class="review-avatar review-avatar-fallback">${initial}</span>`;
  }

  function setMessage(message, isError = false) {
    elements.formMessage.textContent = message;
    elements.formMessage.classList.toggle("is-error", isError);
  }

  // Fenêtre de dialogue personnalisée de la page Avis.
  function showDialog({ title, message, input = false, confirmText = "Compris", cancelText = "Annuler" }) {
    return new Promise(resolve => {
      const previousFocus = document.activeElement;
      const backdrop = document.createElement("div");
      backdrop.className = "review-dialog-backdrop";
      const panel = document.createElement("section");
      panel.className = "review-dialog";
      panel.setAttribute("role", "dialog");
      panel.setAttribute("aria-modal", "true");
      panel.setAttribute("aria-labelledby", "reviewDialogTitle");
      panel.setAttribute("aria-describedby", "reviewDialogMessage");
      const heading = document.createElement("h2");
      heading.id = "reviewDialogTitle";
      heading.textContent = title;
      const copy = document.createElement("p");
      copy.id = "reviewDialogMessage";
      copy.textContent = message;
      panel.append(heading, copy);
      let field = null;
      if (input) {
        const label = document.createElement("label");
        label.className = "review-dialog-label";
        label.textContent = "Motif du signalement";
        field = document.createElement("textarea");
        field.className = "review-dialog-input";
        field.rows = 4;
        field.maxLength = 1000;
        field.placeholder = "Expliquez brièvement le problème...";
        field.required = true;
        label.append(field);
        panel.append(label);
      }
      const actions = document.createElement("div");
      actions.className = "review-dialog-actions";
      const cancel = document.createElement("button");
      cancel.type = "button";
      cancel.className = "button button-secondary";
      cancel.textContent = cancelText;
      const confirmButton = document.createElement("button");
      confirmButton.type = "button";
      confirmButton.className = "button button-primary";
      confirmButton.textContent = confirmText;
      actions.append(cancel, confirmButton);
      panel.append(actions);
      backdrop.append(panel);
      document.body.append(backdrop);
      let closed = false;
      function finish(value) {
        if (closed) return;
        closed = true;
        document.removeEventListener("keydown", onKeydown);
        backdrop.remove();
        if (previousFocus && typeof previousFocus.focus === "function") previousFocus.focus();
        resolve(value);
      }
      function onKeydown(event) {
        if (event.key === "Escape") { event.preventDefault(); finish(null); return; }
        if (event.key === "Tab") {
          const focusable = field ? [field, cancel, confirmButton] : [cancel, confirmButton];
          const first = focusable[0], last = focusable[focusable.length - 1];
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        }
      }
      cancel.addEventListener("click", () => finish(null));
      confirmButton.addEventListener("click", () => {
        if (!field) { finish(true); return; }
        const value = field.value.trim();
        if (!value) {
          field.setCustomValidity("Veuillez indiquer un motif.");
          field.reportValidity();
          field.addEventListener("input", () => field.setCustomValidity(""), { once: true });
          return;
        }
        finish(value);
      });
      backdrop.addEventListener("click", event => { if (event.target === backdrop) finish(null); });
      document.addEventListener("keydown", onKeydown);
      (field || confirmButton).focus();
    });
  }

  function setLoading(message = "Chargement des avis...") {
    elements.list.innerHTML =
      `<p class="reviews-loading">${escapeHTML(message)}</p>`;
  }

  async function loadSession() {
    const { data, error } = await supabase.auth.getSession();

    if (error) {
      console.error("Erreur de session :", error);
      return;
    }

    state.user = data.session?.user || null;
  }

  async function loadProfiles() {
    const { data, error } = await supabase.rpc("get_review_profiles");

    if (error) {
      console.error("Impossible de charger les profils :", error);
      return;
    }

    state.profileMap = new Map(
      (data || []).map(profile => [profile.id, profile])
    );
  }

  async function loadRequests() {
    state.requests = [];

    if (!state.user) return;

    const { data, error } = await supabase
      .from("requests")
      .select("id, created_at")
      .eq("user_id", state.user.id)
      .eq("status", "completed")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Erreur de chargement des prestations :", error);
      return;
    }

    state.requests = data || [];
  }

  async function loadReviews() {
    setLoading();

    const { data, error } = await supabase
      .from("reviews")
      .select("*")
      .eq("review_type", state.type)
      .eq("status", "published")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Erreur de chargement des avis :", error);
      elements.list.innerHTML =
        '<p class="reviews-empty">Impossible de charger les avis pour le moment.</p>';
      return;
    }

    state.reviews = data || [];

    const reviewIds = state.reviews.map(review => review.id);

    state.replies = [];
    state.votes = new Map();

    if (reviewIds.length) {
      const { data: replies, error: replyError } = await supabase
        .from("review_replies")
        .select("*")
        .in("review_id", reviewIds)
        .eq("status", "published")
        .order("created_at", { ascending: true });

      if (replyError) {
        console.error("Erreur de chargement des réponses :", replyError);
      } else {
        state.replies = replies || [];
      }

      const { data: votes, error: voteError } = await supabase
        .rpc("get_review_vote_counts");

      if (voteError) {
        console.error("Erreur de chargement des votes :", voteError);
      } else {
        (votes || []).forEach(item => {
          state.votes.set(item.review_id, Number(item.vote_count));
        });
      }
    }

    await loadProfiles();

    renderReviews();
    updateSummary();
    updateReviewForm();
  }

  function updateSummary() {
    const count = state.reviews.length;

    const average = count
      ? state.reviews.reduce(
          (total, review) => total + Number(review.rating), 0
        ) / count
      : 0;

    elements.average.textContent = count
      ? average.toFixed(1).replace(".", ",")
      : "—";

    elements.stars.textContent = count
      ? stars(Math.round(average))
      : "☆☆☆☆☆";

    elements.count.textContent = count
      ? `${count} avis publié${count > 1 ? "s" : ""}`
      : "Aucun avis pour le moment";
  }

  function updateReviewForm() {
    const isService = state.type === "service";

    elements.formHeading.textContent = isService
      ? "Évaluez votre prestation"
      : "Que pensez-vous du site ?";

    elements.formDescription.textContent = isService
      ? "Partagez votre expérience après une prestation terminée."
      : "Votre avis nous aide à améliorer la navigation et les fonctionnalités du site.";

    elements.requestField.hidden = !isService;
    elements.request.required = isService;
    elements.request.disabled = !isService;

    if (!state.user) {
      elements.form.hidden = true;
      elements.alreadyPosted.hidden = true;
      elements.authNotice.hidden = false;
      return;
    }

    elements.authNotice.hidden = true;

    const ownReviews = state.reviews.filter(
      review => review.user_id === state.user.id
    );

    if (isService) {
      const reviewedIds = new Set(
        ownReviews.map(review => review.request_id)
      );

      const available = state.requests.filter(
        request => !reviewedIds.has(request.id)
      );

      elements.request.innerHTML =
        '<option value="">Sélectionnez une prestation</option>' +
        available.map(request => `
          <option value="${escapeHTML(request.id)}">
            Demande du ${escapeHTML(formatDate(request.created_at))}
          </option>
        `).join("");

      if (!available.length) {
        elements.form.hidden = true;
        elements.alreadyPosted.hidden = false;
        elements.alreadyPosted.textContent = state.requests.length
          ? "Vous avez déjà évalué toutes vos prestations terminées."
          : "Aucune prestation terminée n'est actuellement associée à votre compte.";
        return;
      }
    } else if (ownReviews.length) {
      elements.form.hidden = true;
      elements.alreadyPosted.hidden = false;
      elements.alreadyPosted.textContent =
        "Vous avez déjà publié votre avis sur le site.";
      return;
    }

    elements.alreadyPosted.hidden = true;
    elements.form.hidden = false;
  }

  function renderReply(reply) {
    const isAdminReply = getProfile(reply.user_id).role === "admin";

    return `
      <article class="review-reply ${isAdminReply ? "review-reply-admin" : ""}">
        <div class="review-author-line">
          ${avatar(reply.user_id)}
          <div class="review-author-info">
            <strong>${escapeHTML(displayName(reply.user_id))}</strong>
            ${badges(reply.user_id)}
            <time>${escapeHTML(formatDate(reply.created_at))}</time>
          </div>
        </div>

        <p class="review-comment">${escapeHTML(reply.comment)}</p>

        <div class="review-actions">
          ${state.user ? `
            <button type="button" data-action="reply-to-reply"
              data-id="${escapeHTML(reply.id)}"
              data-review="${escapeHTML(reply.review_id)}">
              Répondre
            </button>
            <button type="button" data-action="report-reply"
              data-id="${escapeHTML(reply.id)}">
              Signaler
            </button>
          ` : ""}

          ${isAdmin() ? `
            <button type="button" data-action="moderate-reply"
              data-id="${escapeHTML(reply.id)}" data-status="hidden">
              Masquer
            </button>
          ` : ""}
        </div>
      </article>
    `;
  }

  function renderReplies(reviewId) {
    const replies = state.replies.filter(
      reply => reply.review_id === reviewId
    );

    const roots = replies.filter(reply => !reply.parent_reply_id);

    if (!roots.length) return "";

    return `
      <div class="review-replies">
        ${roots.map(reply => {
          const children = replies.filter(
            child => child.parent_reply_id === reply.id
          );

          return `
            ${renderReply(reply)}
            ${children.map(renderReply).join("")}
          `;
        }).join("")}
      </div>
    `;
  }

  function renderReview(review) {
    const own = state.user?.id === review.user_id;
    const count = state.votes.get(review.id) || 0;

    return `
      <article class="review-card" id="review-${escapeHTML(review.id)}">
        <div class="review-card-top">
          <div class="review-author-line">
            ${avatar(review.user_id)}
            <div class="review-author-info">
              <strong>${escapeHTML(displayName(review.user_id))}</strong>
              <div class="review-author-badges">${badges(review.user_id)}</div>
              <time>${escapeHTML(formatDate(review.created_at))}</time>
            </div>
          </div>

          <div class="review-rating" aria-label="${Number(review.rating)} sur 5">
            ${stars(review.rating)}
          </div>
        </div>

        <p class="review-comment">${escapeHTML(review.comment)}</p>

        <div class="review-actions">
          <button type="button" data-action="vote"
            data-id="${escapeHTML(review.id)}" ${own ? "disabled" : ""}>
            <span aria-hidden="true">♡</span> Utile (${count})
          </button>

          ${state.user && !own ? `
            <button type="button" data-action="reply"
              data-id="${escapeHTML(review.id)}">
              Répondre
            </button>
            <button type="button" data-action="report-review"
              data-id="${escapeHTML(review.id)}">
              Signaler
            </button>
          ` : ""}

          ${isAdmin() ? `
            <button type="button" data-action="moderate-review"
              data-id="${escapeHTML(review.id)}" data-status="hidden">
              Masquer
            </button>
          ` : ""}
        </div>

        <div class="review-reply-form-slot"
          id="reply-form-${escapeHTML(review.id)}"></div>

        ${renderReplies(review.id)}
      </article>
    `;
  }

  function renderReviews() {
    const sort = elements.sort.value;
    const reviews = [...state.reviews];

    if (sort === "highest") {
      reviews.sort((a, b) => Number(b.rating) - Number(a.rating));
    } else if (sort === "lowest") {
      reviews.sort((a, b) => Number(a.rating) - Number(b.rating));
    } else {
      reviews.sort(
        (a, b) => new Date(b.created_at) - new Date(a.created_at)
      );
    }

    if (!reviews.length) {
      elements.list.innerHTML = `
        <div class="reviews-empty">
          <span>✧</span>
          <h3>Pas encore d'avis</h3>
          <p>Soyez le premier à partager votre expérience dans cette catégorie.</p>
        </div>
      `;
      return;
    }

    elements.list.innerHTML = reviews.map(renderReview).join("");
  }

  async function submitReview(event) {
    event.preventDefault();

    if (!state.user || state.loading) return;

    const rating = Number(elements.rating.value);
    const comment = elements.comment.value.trim();
    const requestId = elements.request.value;

    if (!rating || rating < 1 || rating > 5 || comment.length < 3) {
      setMessage("Veuillez compléter correctement le formulaire.", true);
      return;
    }

    if (state.type === "service" && !requestId) {
      setMessage("Sélectionnez la prestation concernée.", true);
      return;
    }

    const button = elements.form.querySelector('[type="submit"]');
    button.disabled = true;
    setMessage("Publication en cours...");

    const payload = {
      user_id: state.user.id,
      review_type: state.type,
      request_id: state.type === "service" ? requestId : null,
      rating,
      comment,
      status: "published"
    };

    const { error } = await supabase
      .from("reviews")
      .insert(payload);

    button.disabled = false;

    if (error) {
      console.error("Erreur de publication :", error);

      setMessage(
        error.code === "23505"
          ? "Un avis existe déjà pour cette prestation ou cette catégorie."
          : "La publication a échoué. Vérifiez votre connexion et réessayez.",
        true
      );
      return;
    }

    elements.form.reset();
    setMessage("Votre avis a bien été publié. Merci !");
    await refresh();
  }

  function showReplyForm(reviewId, parentReplyId = null) {
    const slot = $(`#reply-form-${CSS.escape(reviewId)}`);

    if (!slot || !state.user) return;

    slot.innerHTML = `
      <form class="inline-reply-form"
        data-review="${escapeHTML(reviewId)}"
        data-parent="${escapeHTML(parentReplyId || "")}">

        <label for="reply-${escapeHTML(reviewId)}">Votre réponse</label>

        <textarea id="reply-${escapeHTML(reviewId)}" rows="3"
          maxlength="1000" minlength="1" required
          placeholder="Écrire une réponse..."></textarea>

        <div class="inline-reply-actions">
          <button class="button button-primary button-small" type="submit">
            Envoyer
          </button>
          <button class="button button-secondary button-small"
            type="button" data-action="cancel-reply">
            Annuler
          </button>
        </div>

        <p class="review-form-message" role="status"></p>
      </form>
    `;

    slot.querySelector("textarea").focus();
  }

  async function submitReply(form) {
    const reviewId = form.dataset.review;
    const parentReplyId = form.dataset.parent || null;
    const comment = $("textarea", form).value.trim();
    const button = $('[type="submit"]', form);

    if (!comment || !state.user) return;

    button.disabled = true;

    const { error } = await supabase
      .from("review_replies")
      .insert({
        review_id: reviewId,
        user_id: state.user.id,
        parent_reply_id: parentReplyId,
        comment,
        status: "published"
      });

    if (error) {
      console.error("Erreur de réponse :", error);
      $(".review-form-message", form).textContent =
        "Impossible de publier cette réponse.";
      button.disabled = false;
      return;
    }

    await refresh();
  }

  async function vote(reviewId) {
    if (!state.user) return;

    const { error } = await supabase
      .from("review_votes")
      .insert({
        review_id: reviewId,
        user_id: state.user.id
      });

    if (error) {
      await showDialog({ title: "Vote non enregistré", message: error.code === "23505" ? "Vous avez déjà voté pour cet avis." : "Impossible d'enregistrer votre vote. Réessayez dans un instant." });
      return;
    }

    await refresh();
  }

  async function report(targetId, targetType) {
    if (!state.user) return;

    const reason = await showDialog({
      title: "Signaler ce contenu",
      message: "Expliquez pourquoi cet avis ou cette réponse vous semble problématique.",
      input: true,
      confirmText: "Envoyer le signalement"
    });

    if (!reason) return;

    const payload = {
      reporter_id: state.user.id,
      reason: reason.trim().slice(0, 1000)
    };

    if (targetType === "review") {
      payload.review_id = targetId;
    } else {
      payload.reply_id = targetId;
    }

    const { error } = await supabase
      .from("review_reports")
      .insert(payload);

    if (error) {
      console.error("Erreur de signalement :", error);
      await showDialog({ title: "Signalement non envoyé", message: error.code === "23505" ? "Vous avez déjà signalé ce contenu." : "Le signalement n'a pas pu être envoyé. Réessayez plus tard." });
      return;
    }

    await showDialog({ title: "Signalement transmis", message: "Merci. Votre signalement a bien été transmis à l'équipe de modération." });
  }

  async function moderate(targetId, targetType, status) {
    if (!isAdmin()) return;

    const table = targetType === "review"
      ? "reviews"
      : "review_replies";

    const { error } = await supabase
      .from(table)
      .update({ status })
      .eq("id", targetId);

    if (error) {
      console.error("Erreur de modération :", error);
      await showDialog({ title: "Modération impossible", message: "La modération a échoué. Vérifiez les autorisations Supabase puis réessayez." });
      return;
    }

    await refresh();
  }

  async function refresh() {
    if (state.loading) return;

    state.loading = true;

    try {
      await loadSession();
      await loadProfiles();
      await loadRequests();
      await loadReviews();
    } finally {
      state.loading = false;
    }
  }

  function switchTab(type) {
    if (type !== "service" && type !== "website") return;

    state.type = type;

    elements.tabs.forEach(tab => {
      const active = tab.dataset.reviewType === type;

      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
    });

    elements.panel.setAttribute(
      "aria-labelledby",
      type === "service" ? "tab-services" : "tab-website"
    );

    elements.heading.textContent = type === "service"
      ? "Avis sur les prestations"
      : "Avis sur le site web";

    elements.sort.value = "recent";
    elements.form.reset();
    setMessage("");

    refresh();
  }

  elements.tabs.forEach(tab => {
    tab.addEventListener("click", () => {
      switchTab(tab.dataset.reviewType);
    });
  });

  elements.sort.addEventListener("change", renderReviews);
  elements.form.addEventListener("submit", submitReview);

  elements.list.addEventListener("click", async event => {
    const button = event.target.closest("[data-action]");
    if (!button) return;

    const action = button.dataset.action;
    const id = button.dataset.id;

    if (action === "vote") await vote(id);
    if (action === "report-review") await report(id, "review");
    if (action === "report-reply") await report(id, "reply");

    if (action === "reply") showReplyForm(id);

    if (action === "reply-to-reply") {
      showReplyForm(button.dataset.review, id);
    }

    if (action === "cancel-reply") {
      button.closest(".inline-reply-form")?.remove();
    }

    if (action === "moderate-review") {
      await moderate(id, "review", button.dataset.status);
    }

    if (action === "moderate-reply") {
      await moderate(id, "reply", button.dataset.status);
    }
  });

  elements.list.addEventListener("submit", async event => {
    const form = event.target.closest(".inline-reply-form");
    if (!form) return;

    event.preventDefault();
    await submitReply(form);
  });

  supabase.auth.onAuthStateChange(() => {
    refresh();
  });

  async function init() {
    await refresh();
  }

  init();
})();
