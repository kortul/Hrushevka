(() => {
  const root = document.documentElement;
  const themeToggle = document.getElementById("themeToggle");
  const layersDrawer = document.getElementById("layersDrawer");

  function setTheme(theme) {
    const next = theme === "light" ? "light" : "dark";
    root.dataset.theme = next;
    try { localStorage.setItem("hrushevka-theme", next); } catch (error) {}
    if (themeToggle) {
      const isDark = next === "dark";
      themeToggle.setAttribute("aria-pressed", String(isDark));
      themeToggle.innerHTML =
        '<span aria-hidden="true">' + (isDark ? "☼" : "☾") + '</span>' +
        '<span class="viewer-theme-label">' + (isDark ? "Светлая тема" : "Тёмная тема") + "</span>";
    }
    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      "content", next === "dark" ? "#101713" : "#f4f1eb"
    );
    window.dispatchEvent(new CustomEvent("hrushevka-theme-change", { detail: { theme: next } }));
  }

  let savedTheme = "dark";
  try { savedTheme = localStorage.getItem("hrushevka-theme") || "dark"; } catch (error) {}
  setTheme(savedTheme);
  themeToggle?.addEventListener("click", () => {
    setTheme(root.dataset.theme === "dark" ? "light" : "dark");
  });

  function adaptLayerDrawer() {
    if (!layersDrawer) return;
    if (window.matchMedia("(max-width: 700px)").matches) layersDrawer.open = false;
    else layersDrawer.open = true;
  }
  adaptLayerDrawer();
  window.addEventListener("resize", adaptLayerDrawer);

  const closeArea = document.querySelector(".viewer-area-close");
  const areaPanel = document.getElementById("modelAreaPanel");
  const areaToggle = document.getElementById("modelAreaToggle");
  closeArea?.addEventListener("click", () => {
    if (areaPanel) areaPanel.hidden = true;
    areaToggle?.setAttribute("aria-expanded", "false");
  });

  window.addEventListener("keydown", event => {
    if (event.key === "Escape" && areaPanel && !areaPanel.hidden) {
      areaPanel.hidden = true;
      areaToggle?.setAttribute("aria-expanded", "false");
    }
  });
})();