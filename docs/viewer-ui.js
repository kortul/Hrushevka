(() => {
  const root = document.documentElement;
  const themeToggle = document.getElementById("themeToggle");
  const layersDrawer = document.getElementById("layersDrawer");
  const requestedMode = new URLSearchParams(window.location.search).get("mode");
  const mode = requestedMode === "design" ? "design" : requestedMode === "kitchen" ? "kitchen" : "asbuilt";
  document.body.dataset.viewMode = mode;
  document.querySelectorAll("[data-plan-mode]").forEach(link => {
    const active = link.dataset.planMode === mode;
    link.classList.toggle("is-active", active);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });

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
    if (document.body.dataset.kitchenMode === "true" || window.matchMedia("(max-width: 700px)").matches) layersDrawer.open = false;
    else layersDrawer.open = true;
  }
  adaptLayerDrawer();
  window.addEventListener("resize", adaptLayerDrawer);
  if (mode === "kitchen") {
    const kitchenTab = document.getElementById("kitchenModeTab");
    kitchenTab?.classList.add("is-active");
    kitchenTab?.setAttribute("aria-pressed", "true");
  }
  if (mode === "design") {
    if (layersDrawer) layersDrawer.hidden = true;
    const projectCard = document.querySelector(".viewer-project-card");
    if (projectCard) projectCard.hidden = true;
    document.querySelectorAll("#modelDimensionsToggle,#modelAreaToggle").forEach(button => {
      button.hidden = true;
      button.disabled = true;
    });
  }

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