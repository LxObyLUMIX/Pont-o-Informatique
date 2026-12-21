"use strict";

(() => {
  const MOBILE_QUERY = "(max-width: 860px)";
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

function setFooterYear() {
    const year = String(new Date().getFullYear());

    $$("#year").forEach((node) => {
      node.textContent = year;
    });
  }

function setupNavigation() {
    const button = $("#menuBtn");
    const nav = $("#navlinks");

    if (!button || !nav) return;

    const media = window.matchMedia(MOBILE_QUERY);

    const close = ({ restoreFocus = false } = {}) => {
      nav.classList.remove("is-open");
      button.setAttribute("aria-expanded", "false");
      button.setAttribute("aria-label", "Ouvrir le menu");
      nav.inert = media.matches;

      if (restoreFocus) button.focus();
    };

    const open = () => {
      nav.classList.add("is-open");
      button.setAttribute("aria-expanded", "true");
      button.setAttribute("aria-label", "Fermer le menu");
      nav.inert = false;

      const firstLink = $("a", nav);

      if (firstLink) firstLink.focus();
    };

    const syncViewport = () => {
      if (!media.matches) {
        nav.classList.remove("is-open");
        nav.inert = false;
        button.setAttribute("aria-expanded", "false");
        button.setAttribute("aria-label", "Ouvrir le menu");
      } else if (button.getAttribute("aria-expanded") !== "true") {
        nav.inert = true;
      }
    };

    button.addEventListener("click", () => {
      if (!media.matches) return;

      button.getAttribute("aria-expanded") === "true"
        ? close()
        : open();
    });

    nav.addEventListener("click", (event) => {
      if (event.target.closest("a")) close();
    });

    document.addEventListener("keydown", (event) => {
      if (
        event.key === "Escape" &&
        button.getAttribute("aria-expanded") === "true"
      ) {
        close({ restoreFocus: true });
      }
    });

    document.addEventListener("pointerdown", (event) => {
      if (button.getAttribute("aria-expanded") !== "true") return;

      if (!nav.contains(event.target) && !button.contains(event.target)) {
        close();
      }
    });

    if (media.addEventListener) {
      media.addEventListener("change", syncViewport);
    } else {
      media.addListener(syncViewport);
    }

    syncViewport();

    const currentPage = document.body.dataset.page;

    if (currentPage) {
      const currentLink = $(`.site-nav a[data-page="${currentPage}"]`);

      if (currentLink) {
        currentLink.setAttribute("aria-current", "page");
      }
    }
  }

function setupRevealAnimations() {
    if (!("IntersectionObserver" in window)) return;

    document.documentElement.classList.add("js-ready");

    const observer = new IntersectionObserver((entries, instance) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;

        entry.target.classList.add("is-visible");
        instance.unobserve(entry.target);
      });
    }, {
      threshold: 0.12,
      rootMargin: "0px 0px -35px 0px"
    });

    $$(".reveal").forEach((element) => {
      observer.observe(element);
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    setFooterYear();
    setupNavigation();
    setupRevealAnimations();
  });
})();
