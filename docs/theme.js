// Light/dark button. Follows the device setting until the reader picks the other theme.
// Loaded in <head> so a saved choice applies before the page is drawn.
(() => {
  const KEY = "theme";
  const device = matchMedia("(prefers-color-scheme: dark)");
  const deviceTheme = () => device.matches ? "dark" : "light";
  const saved = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const ICONS = {
    light: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    dark: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
  };
  let button;

  const current = () => document.documentElement.dataset.theme || deviceTheme();

  function draw() {
    if (!button) return;
    const theme = current();
    const label = `Switch to ${theme === "dark" ? "light" : "dark"} mode`;
    button.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[theme]}</svg>`;
    button.setAttribute("aria-label", label);
    button.title = label;
  }

  function apply(theme) {
    if (ICONS[theme]) document.documentElement.dataset.theme = theme;
    else delete document.documentElement.dataset.theme;
    draw();
  }

  apply(saved());
  device.addEventListener("change", draw);
  // Coming back with the Back button can restore a page that still has the old theme.
  addEventListener("pageshow", () => apply(saved()));

  addEventListener("DOMContentLoaded", () => {
    button = document.createElement("button");
    button.type = "button";
    button.className = "theme";
    button.onclick = () => {
      const theme = current() === "dark" ? "light" : "dark";
      // Choosing the device's own theme drops the override, so the page follows the device again.
      try {
        if (theme === deviceTheme()) localStorage.removeItem(KEY);
        else localStorage.setItem(KEY, theme);
      } catch {}
      apply(theme === deviceTheme() ? null : theme);
    };
    draw();
    document.querySelector("main").prepend(button);
  });
})();
