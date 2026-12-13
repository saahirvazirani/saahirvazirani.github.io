(() => {
  const viewButton = document.querySelector(".view-toggle");
  function setView(extended) {
    if (!viewButton) return;
    document.documentElement.dataset.view = extended ? "extended" : "compact";
    viewButton.textContent = extended ? "Compact mode" : "Extended mode";
    viewButton.setAttribute("aria-expanded", String(extended));
  }
  if (viewButton) {
    viewButton.hidden = false;
    setView(!!window.location.hash && window.location.hash !== "#page-title");
    viewButton.addEventListener("click", () => {
      const extended = document.documentElement.dataset.view !== "extended";
      setView(extended);
      if (!extended) { history.replaceState(null, "", location.pathname); window.scrollTo(0, 0); }
    });
  }
  function openHashTarget() {
    if (!window.location.hash) return;
    let id;
    try {
      id = decodeURIComponent(window.location.hash.slice(1));
    } catch {
      return;
    }
    reveal(id);
  }
  function reveal(id) {
    const target = document.getElementById(id);
    if (target && id !== "page-title") setView(true);
    if (target?.tagName === "DETAILS") target.open = true;
  }

  // Reveal compact destinations before the browser performs fragment navigation.
  document.addEventListener?.("click", event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    reveal(link.hash.slice(1));
  });
  openHashTarget();
  window.addEventListener("hashchange", openHashTarget);

  const navLinks = [...document.querySelectorAll('nav a[href^="#"]')];
  const destinations = navLinks
    .map(link => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

  if (destinations.length && "IntersectionObserver" in window) {
    const visibleSections = new Set();
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) visibleSections.add(entry.target);
        else visibleSections.delete(entry.target);
      });
      const current = destinations.find(section => visibleSections.has(section));
      navLinks.forEach(link => {
        if (current && link.hash === `#${current.id}`) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
    }, { rootMargin: "-15% 0px -55% 0px" });
    destinations.forEach(section => observer.observe(section));
  }
})();
