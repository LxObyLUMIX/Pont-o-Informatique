"use strict";

(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  let supabaseClientPromise = null;

function appendScriptOnce(src, attribute, isReady) {
    if (isReady()) return Promise.resolve();

    const existing = document.querySelector(`script[${attribute}]`);

    if (existing) {
      return new Promise((resolve, reject) => {
        if (isReady()) {
          resolve();
          return;
        }

        existing.addEventListener("load", resolve, { once: true });
        existing.addEventListener("error", () => {
          reject(new Error("Impossible de charger un composant Supabase."));
        }, { once: true });
      });
    }

    return new Promise((resolve, reject) => {
      const script = document.createElement("script");

      script.src = src;
      script.async = true;
      script.setAttribute(attribute, "");

      script.onload = resolve;

      script.onerror = () => {
        reject(new Error("Impossible de charger un composant Supabase."));
      };

      document.head.appendChild(script);
    });
  }

function getSupabaseClient() {
    if (window.pontoSupabase) {
      return Promise.resolve(window.pontoSupabase);
    }

    if (!supabaseClientPromise) {
      supabaseClientPromise = (async () => {
        await appendScriptOnce(
          "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2",
          "data-ponto-supabase-cdn",
          () => Boolean(window.supabase)
        );

        await appendScriptOnce(
          new URL("../js/shared/supabase-config.js", document.baseURI).href,
          "data-ponto-supabase-config",
          () => Boolean(window.pontoSupabase)
        );

        if (!window.pontoSupabase) {
          throw new Error("La configuration Supabase est introuvable.");
        }

        return window.pontoSupabase;
      })();
    }

    return supabaseClientPromise;
  }

function localDateString(date = new Date()) {
    const local = new Date(
      date.getTime() - date.getTimezoneOffset() * 60000
    );

    return local.toISOString().slice(0, 10);
  }

function setupDateMinimum() {
    const date = $("#date");

    if (date) {
      if (date.tagName === "INPUT") date.min = localDateString();
    }
  }

const SERVICE_LABELS = {
    "depannage": "Dépannage informatique",
    "domicile": "Dépannage à domicile",
    "distance": "Dépannage à distance",
    "diagnostic": "Diagnostic informatique",
    "windows": "Installation Windows",
    "reinstallation-windows": "Réinstallation Windows",
    "linux": "Installation Linux",
    "logiciels": "Installation de logiciels",
    "nettoyage": "Nettoyage logiciel",
    "securite": "Analyse de sécurité / logiciels malveillants",
    "pilotes": "Pilotes & logiciels",
    "optimisation": "Optimisation PC",
    "sauvegarde": "Sauvegarde de données",
    "recuperation": "Étude de récupération de données",
    "reseau": "Configuration réseau",
    "wifi": "Configuration Wi-Fi",
    "imprimante": "Configuration imprimante",
    "site-web": "Création de site web",
    "amelioration-site": "Amélioration de site web",
    "conseil-numerique": "Conseil numérique",
    "recuperation-compte": "Accompagnement à la récupération d’un compte Windows",
    "autre": "Autre demande"
  };

async function saveRequestForConnectedClient(form, getValue) {
    const supabase = await getSupabaseClient();

    const { data, error } = await supabase.auth.getSession();

    if (error) {
      throw error;
    }

    const user = data.session?.user;

    // Un visiteur sans compte conserve le fonctionnement Formspree.
    if (!user) {
      return false;
    }

    const equipmentParts = [
      getValue("device"),
      getValue("system"),
      getValue("brand"),
      getValue("model")
    ].filter(Boolean);

    const city = getValue("city");
    const method = getValue("method");
    const description = getValue("details");

    const additionalDetails = [
      getValue("available_slot") ? `Créneau proposé souhaité (UTC) : ${getValue("available_slot")}` : "",
      city ? `Ville : ${city}` : "",
      method ? `Mode souhaité : ${method}` : "",
      description ? `Description : ${description}` : ""
    ].filter(Boolean).join("\n\n");

    const request = {
      user_id: user.id,
      slot_id: form.elements.namedItem("available_slot")?.selectedOptions?.[0]?.dataset.slotId || null,
      contact_name: getValue("fullname"),
      contact_email: getValue("email"),
      contact_phone: getValue("phone") || null,
      equipment: equipmentParts.length
        ? equipmentParts.join(" — ")
        : null,
      service: SERVICE_LABELS[getValue("service")] ||
        getValue("service") ||
        "Autre demande",
      preferred_date: getValue("date") || null,
      preferred_time: getValue("available_slot") ? new Date(getValue("available_slot")).toTimeString().slice(0, 8) : null,
      details: additionalDetails || null
    };

    const { error: insertError } = await supabase
      .from("requests")
      .insert(request);

    if (insertError) {
      throw insertError;
    }

    return true;
  }

function setupBookingWizard() {
    const form = $("#bookingForm");

    if (!form) return;

    const steps = $$(".form-step", form);
    const previous = $("#prevStep", form);
    const next = $("#nextStep", form);
    const finish = $("#finishBooking", form);

    const counter = $("#stepCounter");
    const title = $("#stepTitle");
    const percent = $("#progressPercent");
    const bar = $("#progressBar");
    const fill = $("#progressFill");

    const error = $("#bookingError", form);
    const message = $("#formMessage", form);
    const summary = $("#bookingSummary", form);

    const stepNames = [
      "Vos coordonnées",
      "Votre équipement",
      "Votre intervention",
      "Description",
      "Récapitulatif"
    ];

    let current = 0;

    const getField = (name) => {
      return form.elements.namedItem(name);
    };

    const getValue = (name) => {
      const field = getField(name);

      if (!field) return "";

      if (field.type === "checkbox") {
        return field.checked ? "Oui" : "Non";
      }

      return String(field.value || "").trim();
    };

    const displayValue = (name) => {
      const field = getField(name);
      const value = getValue(name);

      if (!value) return "Non renseigné";

      if (name === "available_slot") {
        const d = new Date(value);
        return Number.isNaN(d.getTime()) ? value : d.toLocaleString("fr-FR");
      }

      if (name === "service") {
        return SERVICE_LABELS[value] || "Autre demande";
      }

      if (field && field.tagName === "SELECT") {
        const option =
          field.selectedOptions && field.selectedOptions[0];

        return option ? option.textContent.trim() : value;
      }

      if (name === "date") {
        const parts = value.split("-");

        return parts.length === 3
          ? `${parts[2]}/${parts[1]}/${parts[0]}`
          : value;
      }

      return value;
    };

    const clearError = () => {
      if (!error) return;

      error.hidden = true;
      error.textContent = "";

      $$("[aria-invalid=true]", form).forEach((field) => {
        field.removeAttribute("aria-invalid");
      });
    };

    const validateStep = (index) => {
      clearError();

      if (index === 2) {
        const slot = form.elements.namedItem("available_slot");
        if (!slot || slot.disabled || !slot.value || !form.elements.namedItem("date").value) {
          error.hidden = false;
          error.textContent = "Sélectionnez un créneau disponible pour continuer.";
          if (slot && !slot.disabled) slot.focus();
          return false;
        }
      }

      const fields = $$( 
        "input,select,textarea",
        steps[index]
      ).filter((field) => {
        return !field.disabled && field.willValidate;
      });

      for (const field of fields) {
        if (!field.checkValidity()) {
          field.setAttribute("aria-invalid", "true");

          error.hidden = false;

          error.textContent = field.validity.valueMissing
            ? "Ce champ est obligatoire. Merci de le compléter."
            : "Cette information ne semble pas valide. Vérifiez le format saisi.";

          field.focus();

          return false;
        }

        field.removeAttribute("aria-invalid");
      }

      return true;
    };

    const addSummaryCard = (heading, pairs, wide = false) => {
      const card = document.createElement("section");

      card.className =
        `summary-card${wide ? " summary-card-wide" : ""}`;

      const h = document.createElement("h4");
      h.textContent = heading;

      card.append(h);

      pairs.forEach(([label, value]) => {
        const row = document.createElement("div");
        row.className = "summary-row";

        const key = document.createElement("span");
        key.textContent = label;

        const val = document.createElement("strong");
        val.textContent = value;

        row.append(key, val);
        card.append(row);
      });

      return card;
    };

    const buildSummary = () => {
      if (!summary) return;

      summary.replaceChildren();

      summary.append(
        addSummaryCard("Vos coordonnées", [
          ["Nom", displayValue("fullname")],
          ["E-mail", displayValue("email")],
          ["Téléphone", displayValue("phone")],
          ["Ville", displayValue("city")]
        ]),

        addSummaryCard("Votre équipement", [
          ["Type", displayValue("device")],
          ["Système", displayValue("system")],
          ["Marque", displayValue("brand")],
          ["Modèle", displayValue("model")]
        ]),

        addSummaryCard("Votre intervention", [
          ["Prestation", displayValue("service")],
          ["Mode", displayValue("method")],
          ["Date souhaitée", displayValue("date")],
          ["Créneau sélectionné", displayValue("available_slot")]
        ]),

        addSummaryCard("Votre description", [
          ["Détails", displayValue("details")]
        ], true)
      );

      const editButtons = [
        ["Modifier les coordonnées", 0],
        ["Modifier l’équipement", 1],
        ["Modifier l’intervention", 2],
        ["Modifier la description", 3]
      ];

      editButtons.forEach(([label, index]) => {
        const button = document.createElement("button");

        button.type = "button";
        button.className = "summary-edit";
        button.textContent = label;

        button.addEventListener("click", () => {
          showStep(index, true);
        });

        summary.append(button);
      });
    };

    const showStep = (index, focusHeading = false) => {
      current = Math.max(
        0,
        Math.min(index, steps.length - 1)
      );

      steps.forEach((step, i) => {
        const active = i === current;

        step.hidden = !active;
        step.classList.toggle("is-active", active);
      });

      const value = Math.round(
        ((current + 1) / steps.length) * 100
      );

      counter.textContent =
        `ÉTAPE ${current + 1} SUR ${steps.length}`;

      title.textContent = stepNames[current];
      percent.textContent = `${value} %`;
      fill.style.width = `${value}%`;

      bar.setAttribute(
        "aria-valuenow",
        String(current + 1)
      );

      previous.disabled = current === 0;
      next.hidden = current === steps.length - 1;
      finish.hidden = current !== steps.length - 1;

      clearError();

      if (current === steps.length - 1) {
        buildSummary();
      }

      if (focusHeading) {
        const heading = $("h3", steps[current]);

        if (heading) {
          heading.setAttribute("tabindex", "-1");
          heading.focus();
        }
      }
    };

    const params = new URLSearchParams(window.location.search);
    const requestedService = params.get("service");
    const serviceSelect = $("#service", form);

    if (
      serviceSelect &&
      requestedService &&
      Object.prototype.hasOwnProperty.call(
        SERVICE_LABELS,
        requestedService
      )
    ) {
      const allowedOption = Array.from(
        serviceSelect.options
      ).find((option) => {
        return option.value === requestedService;
      });

      if (allowedOption) {
        serviceSelect.value = requestedService;
      }
    }

    next.addEventListener("click", () => {
      if (!validateStep(current)) return;

      showStep(current + 1, true);
    });

    previous.addEventListener("click", () => {
      showStep(current - 1, true);
    });

    form.addEventListener("keydown", (event) => {
      if (
        event.key === "Enter" &&
        event.target.tagName !== "TEXTAREA" &&
        event.target.tagName !== "BUTTON"
      ) {
        event.preventDefault();

        if (current < steps.length - 1) {
          next.click();
        }
      }
    });

    form.addEventListener("input", (event) => {
      if (event.target.matches("[aria-invalid=true]")) {
        event.target.removeAttribute("aria-invalid");
      }

      if (
        event.target.type === "checkbox" &&
        current === steps.length - 1
      ) {
        clearError();
      }
    });

    /* =====================================================
       ENVOI DE LA DEMANDE
       FORMSPREE + SUPABASE POUR LES CLIENTS CONNECTÉS
       ===================================================== */

    form.addEventListener("submit", async (event) => {
      event.preventDefault();

      if (current !== steps.length - 1) {
        if (validateStep(current)) {
          showStep(current + 1, true);
        }

        return;
      }

      clearError();

      const consent = $("#contact_authorization", form);

      if (!consent || !consent.checked) {
        error.hidden = false;

        error.textContent =
          "Merci de confirmer les informations avant d’envoyer votre demande.";

        if (consent) consent.focus();

        return;
      }

      const selectedSlot = form.elements.namedItem("available_slot");
      if (!selectedSlot || selectedSlot.disabled || !selectedSlot.value) {
        showStep(2, true);
        error.hidden = false;
        error.textContent = "Sélectionnez un créneau disponible avant d’envoyer votre demande.";
        return;
      }

      const requiredGroups = [0, 1, 2, 3];

      for (const index of requiredGroups) {
        const fields = $$(
          "input,select,textarea",
          steps[index]
        ).filter((field) => field.willValidate);

        const invalid = fields.find((field) => {
          return !field.checkValidity();
        });

        if (invalid) {
          showStep(index, true);
          validateStep(index);
          return;
        }
      }

      const honeypot = form.elements.namedItem("_gotcha");

      if (honeypot && honeypot.value) return;

      finish.disabled = true;

      const originalButtonText = finish.textContent;

      finish.textContent = "Envoi en cours…";
      message.hidden = true;
      message.classList.remove("is-error");

      try {
        /* 1. Envoi de l'e-mail via Formspree */

        const response = await fetch(form.action, {
          method: "POST",
          body: new FormData(form),
          headers: {
            Accept: "application/json"
          }
        });

        if (!response.ok) {
          let details = "";

          try {
            const result = await response.json();

            if (result && Array.isArray(result.errors)) {
              details = result.errors
                .map((item) => item.message)
                .join(" ");
            }
          } catch (_) {}

          throw new Error(
            details ||
            "Le service n’a pas accepté l’envoi. Vérifiez la configuration Formspree et réessayez."
          );
        }

        /* 2. Enregistrement dans Supabase si connecté */

        let savedInClientAccount = false;
        let accountSyncFailed = false;

        try {
          savedInClientAccount = await saveRequestForConnectedClient(
            form,
            getValue
          );
        } catch (syncError) {
          accountSyncFailed = true;

          console.error(
            "La demande a été envoyée par Formspree, mais son enregistrement Supabase a échoué :",
            syncError
          );
        }

        /* 3. Message adapté au résultat réel */

        message.hidden = false;

        if (savedInClientAccount) {
          message.textContent =
            "Votre demande a bien été transmise et enregistrée dans votre espace client. Merci ! Elle doit maintenant être étudiée ; votre rendez-vous n’est pas encore confirmé.";

        } else if (accountSyncFailed) {
          message.textContent =
            "Votre demande a bien été transmise par e-mail. Cependant, la synchronisation avec l’espace client n’a pas pu être vérifiée. Si vous étiez connecté, votre demande pourrait ne pas apparaître dans votre tableau de bord. Évitez de renvoyer le formulaire et contactez-nous si nécessaire.";

        } else {
          message.textContent =
            "Votre demande a bien été transmise. Merci ! Elle doit maintenant être étudiée ; votre rendez-vous n’est pas encore confirmé. Vous pouvez être recontacté à l’adresse e-mail indiquée.";
        }

        finish.textContent = "Demande transmise ✓";

        form.querySelectorAll(
          ".form-step, .step-actions, .form-footnote"
        ).forEach((element) => {
          element.hidden = true;
        });

        message.scrollIntoView({
          behavior: window.matchMedia(
            "(prefers-reduced-motion: reduce)"
          ).matches ? "auto" : "smooth",
          block: "nearest"
        });

      } catch (submissionError) {
        message.hidden = false;
        message.classList.add("is-error");

        message.textContent =
          submissionError.message ||
          "Une erreur est survenue pendant l’envoi. Vos réponses sont conservées : réessayez dans quelques instants.";

        finish.disabled = false;
        finish.textContent = originalButtonText;
      }
    });

    showStep(0);
  }

  async function setupAvailableSlots() {
    const dateField = document.getElementById("date");
    const slot = document.getElementById("availableSlot");
    const help = document.getElementById("slotHelp");
    if (!dateField || !slot || !help) return;

    const option = (value, label) => {
      const o = document.createElement("option");
      o.value = value;
      o.textContent = label;
      return o;
    };
    const localDay = d => {
      const y = d.getFullYear(), m = String(d.getMonth()+1).padStart(2,"0"), day = String(d.getDate()).padStart(2,"0");
      return y+"-"+m+"-"+day;
    };
    const dateLabel = d => new Intl.DateTimeFormat("fr-FR", {
      weekday:"long", day:"numeric", month:"long", year:"numeric"
    }).format(d);
    const timeLabel = d => new Intl.DateTimeFormat("fr-FR", {
      hour:"2-digit", minute:"2-digit"
    }).format(d);
    let slots = [];
    const renderHours = () => {
      const matches = slots.filter(s => localDay(new Date(s.starts_at)) === dateField.value);
      slot.replaceChildren(option("", "Sélectionner une heure"));
      matches.forEach(s => {
        const item = option(new Date(s.starts_at).toISOString(), timeLabel(new Date(s.starts_at)));
        item.dataset.slotId = s.id;
        slot.append(item);
      });
      slot.disabled = !dateField.value || !matches.length;
      help.textContent = dateField.value ? "Choisissez une heure disponible pour cette date. Votre demande reste à confirmer." : "Sélectionnez d’abord une date disponible.";
    };
    dateField.addEventListener("change", renderHours);
    try {
      const db = await getSupabaseClient();
      const {data, error} = await db.rpc("ponto_available_slots");
      if (error) throw error;
      slots = (data || []).filter(s => new Date(s.starts_at).getTime() > Date.now())
        .sort((a,b) => new Date(a.starts_at) - new Date(b.starts_at));
      dateField.replaceChildren(option("", slots.length ? "Sélectionner une date" : "Aucune date disponible"));
      const days = new Set();
      slots.forEach(s => {
        const d = new Date(s.starts_at), day = localDay(d);
        if (!days.has(day)) {
          days.add(day);
          dateField.append(option(day, dateLabel(d)));
        }
      });
      dateField.disabled = !slots.length;
      renderHours();
      if (!slots.length) help.textContent = "Aucun créneau disponible pour le moment.";
    } catch (_) {
      dateField.replaceChildren(option("", "Dates indisponibles"));
      dateField.disabled = true;
      slot.replaceChildren(option("", "Heures indisponibles"));
      slot.disabled = true;
      help.textContent = "Impossible de charger les disponibilités. Actualisez la page pour réessayer.";
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    setupDateMinimum();
    setupBookingWizard();
    setupAvailableSlots();
  });
})();
