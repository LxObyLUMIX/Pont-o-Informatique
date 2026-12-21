"use strict";

(() => {
  const $ = (selector, root = document) => root.querySelector(selector);

function setupContactForm() {
    const form = $("#contactForm");
    const message = $("#contactFormMessage");

    if (!form || !message) return;

    form.addEventListener("submit", async (event) => {
      event.preventDefault();

      if (!form.reportValidity()) return;

      const honeypot = form.elements.namedItem("_gotcha");

      if (honeypot && honeypot.value) return;

      const submit = form.querySelector('button[type="submit"]');

      if (!submit) return;

      const originalText = submit.textContent;

      submit.disabled = true;
      submit.textContent = "Envoi en cours…";

      message.hidden = true;
      message.classList.remove("is-error");

      try {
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
            "Le message n’a pas pu être envoyé. Vérifiez la configuration du formulaire et réessayez."
          );
        }

        form.reset();

        message.hidden = false;
        message.textContent =
          "Votre message a bien été envoyé. Merci ! Vous pourrez recevoir une réponse à l’adresse e-mail indiquée.";

        submit.textContent = "Message envoyé ✓";

        message.focus();

      } catch (submissionError) {
        message.hidden = false;
        message.classList.add("is-error");

        message.textContent =
          submissionError.message ||
          "Une erreur est survenue pendant l’envoi. Vos informations sont conservées : réessayez dans quelques instants.";

        submit.disabled = false;
        submit.textContent = originalText;

        message.focus();
      }
    });
  }

  document.addEventListener("DOMContentLoaded", setupContactForm);
})();
