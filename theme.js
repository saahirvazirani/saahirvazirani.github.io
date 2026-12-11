(() => {
  const root = document.documentElement;
  const storageKey = "saahir-theme";
  const media = window.matchMedia("(prefers-color-scheme: light)");
  const colors = { dark: "#080b12", light: "#f6f7fb" };

  function savedTheme() {
    try {
      const value = window.localStorage.getItem(storageKey);
      return value === "light" || value === "dark" ? value : null;
    } catch {
      return null;
    }
  }

  function applyTheme(theme) {
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", colors[theme]);
    const button = document.querySelector(".theme-toggle");
    if (button) {
      const next = theme === "dark" ? "light" : "dark";
      button.textContent = next[0].toUpperCase() + next.slice(1);
      button.setAttribute("aria-label", `Switch to ${next} theme`);
      button.setAttribute("aria-pressed", String(theme === "light"));
    }
  }

  function systemTheme() {
    return media.matches ? "light" : "dark";
  }

  applyTheme(savedTheme() || systemTheme());

  document.addEventListener("DOMContentLoaded", () => {
    applyTheme(root.dataset.theme || systemTheme());
    document.querySelector(".theme-toggle")?.addEventListener("click", () => {
      const theme = root.dataset.theme === "light" ? "dark" : "light";
      try {
        window.localStorage.setItem(storageKey, theme);
      } catch {
        // The theme still changes for this page when storage is unavailable.
      }
      applyTheme(theme);
    });
  });

  media.addEventListener("change", () => {
    if (!savedTheme()) applyTheme(systemTheme());
  });
})();
