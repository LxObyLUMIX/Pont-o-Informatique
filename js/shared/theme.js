(() => {
  "use strict";

  const STORAGE_KEY = "ponto-theme";
  const root = document.documentElement;

  function getPreferredTheme() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "light" || saved === "dark") return saved;
    } catch (_) {}
    return "dark";
  }

  function applyTheme(theme) {
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
    const button = document.getElementById("themeToggle");
    if (button) {
      const isLight = theme === "light";
      button.textContent = isLight ? "☾ Mode sombre" : "☀ Mode clair";
      button.setAttribute("aria-label", isLight
        ? "Activer le mode sombre"
        : "Activer le mode clair");
      button.setAttribute("aria-pressed", String(isLight));
    }
  }

  function initTheme() {
    applyTheme(getPreferredTheme());

    const button = document.createElement("button");
    button.type = "button";
    button.id = "themeToggle";
    button.className = "theme-toggle";
    button.addEventListener("click", () => {
      const next = root.dataset.theme === "light" ? "dark" : "light";
      applyTheme(next);
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch (_) {}
    });

    document.body.appendChild(button);
    applyTheme(root.dataset.theme || "dark");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initTheme, { once: true });
  } else {
    initTheme();
  }
})();
