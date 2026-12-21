(() => {
  // Dark is the default theme; the visitor can switch back to the original light palette.
  const themeToggle = document.getElementById("themeToggle");
  const themeRoot = document.documentElement;
  function setTheme(theme) {
    const next = theme === "light" ? "light" : "dark";
    themeRoot.dataset.theme = next;
    try { localStorage.setItem("hrushevka-theme", next); } catch (e) {}
    if (themeToggle) {
      const isDark = next === "dark";
      themeToggle.setAttribute("aria-pressed", String(isDark));
      themeToggle.innerHTML = '<span aria-hidden="true">' + (isDark ? '☼' : '☾') + '</span><span class="theme-toggle-label">' + (isDark ? 'Светлая тема' : 'Тёмная тема') + '</span>';
    }
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next === "dark" ? "#101713" : "#f4f1eb");
    window.dispatchEvent(new CustomEvent("hrushevka-theme-change", {detail:{theme:next}}));
  }
  let savedTheme = "dark";
  try { savedTheme = localStorage.getItem("hrushevka-theme") || "dark"; } catch (e) {}
  setTheme(savedTheme);
  if (themeToggle) themeToggle.addEventListener("click", () => setTheme(themeRoot.dataset.theme === "dark" ? "light" : "dark"));

  const ids = ["perimeter","height","openings","coats","coverage","reserve"];
  const fields = Object.fromEntries(ids.map(id => [id, document.getElementById(id)]));
  const fmt = n => new Intl.NumberFormat("ru-RU",{minimumFractionDigits:2,maximumFractionDigits:2}).format(n);
  function calculate(){
    const v = Object.fromEntries(ids.map(id => [id, Number(fields[id].value)]));
    const valid = Object.values(v).every(Number.isFinite) && v.perimeter >= 0 && v.height > 0 && v.openings >= 0 && v.coats >= 1 && v.coverage > 0 && v.reserve >= 0;
    const result = document.getElementById("litersResult");
    const message = document.getElementById("calcMessage");
    if(!valid){result.innerHTML = "— <small>л</small>"; message.textContent = "Проверьте значения: высота и укрывистость должны быть больше нуля."; return;}
    const gross = v.perimeter * v.height;
    const net = Math.max(0, gross - v.openings);
    const base = net * v.coats / v.coverage;
    const total = base * (1 + v.reserve / 100);
    document.getElementById("grossArea").textContent = fmt(gross) + " м²";
    document.getElementById("netArea").textContent = fmt(net) + " м²";
    document.getElementById("baseLiters").textContent = fmt(base) + " л";
    result.innerHTML = fmt(total) + " <small>л</small>";
    message.textContent = "Расчёт ориентировочный. Вычтите проёмы, учитывайте фактуру, цвет, паспортную укрывистость и фасовку.";
  }
  ids.forEach(id => fields[id].addEventListener("input", calculate));
  calculate();

  const checks = [...document.querySelectorAll("#checklist input[type=checkbox]")];
  const storageKey = "hrushevka-paint-checklist-v1";
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
    checks.forEach((box,i) => box.checked = Boolean(saved[i]));
  } catch(e) {}
  function updateChecks(){
    const checked = checks.filter(c=>c.checked).length;
    document.getElementById("checkProgress").textContent = checked + " / " + checks.length + " проверено";
    try { localStorage.setItem(storageKey, JSON.stringify(checks.map(c=>c.checked))); } catch(e) {}
  }
  checks.forEach(c=>c.addEventListener("change",updateChecks));
  updateChecks();

  const search = document.getElementById("siteSearch");
  const searchable = [...document.querySelectorAll(".searchable")];
  search.addEventListener("input",()=>{
    const q = search.value.trim().toLocaleLowerCase("ru");
    let shown = 0;
    searchable.forEach(section=>{
      const text = (section.innerText + " " + (section.dataset.search||"")).toLocaleLowerCase("ru");
      const match = !q || text.includes(q);
      section.classList.toggle("search-hidden",!match);
      if(match) shown++;
    });
    let empty = document.getElementById("noResults");
    if(!empty){
      empty = document.createElement("div");
      empty.id="noResults"; empty.className="no-results";
      empty.textContent="По этому запросу ничего не найдено. Попробуйте другое слово.";
      document.querySelector(".content").prepend(empty);
    }
    empty.style.display = q && shown===0 ? "block" : "none";
  });
  document.addEventListener("keydown",e=>{
    if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="k"){e.preventDefault();search.focus();}
    if(e.key==="Escape"){search.value="";search.dispatchEvent(new Event("input"));search.blur();}
  });

  const nav = [...document.querySelectorAll(".side-link")].filter(a => (a.getAttribute("href") || "").startsWith("#"));
  const sections = nav.map(a=>document.querySelector(a.getAttribute("href"))).filter(Boolean);
  if("IntersectionObserver" in window){
    const observer = new IntersectionObserver(entries=>{
      entries.forEach(entry=>{
        if(entry.isIntersecting){
          nav.forEach(a=>a.classList.toggle("active",a.getAttribute("href")==="#"+entry.target.id));
        }
      });
    },{rootMargin:"-20% 0px -65% 0px"});
    sections.forEach(section=>observer.observe(section));
  }
})();