(() => {
  function openHashTarget() {
    if (!window.location.hash) return;
    let id;
    try {
      id = decodeURIComponent(window.location.hash.slice(1));
    } catch {
      return;
    }
    const target = document.getElementById(id);
    if (target?.tagName === "DETAILS") target.open = true;
  }

  openHashTarget();
  window.addEventListener("hashchange", openHashTarget);

  const safetyButton = document.querySelector(".safety-toggle");
  if (safetyButton) {
    const phrase = "ai safety";
    let typed = "";
    let resetTimer;

    function setSafetyMode(active) {
      if (active) document.documentElement.dataset.safety = "active";
      else delete document.documentElement.dataset.safety;
      safetyButton.textContent = active ? "Reset AI safety mode" : "Explore AI safety mode";
      safetyButton.setAttribute("aria-pressed", String(active));
    }

    safetyButton.hidden = false;
    setSafetyMode(document.documentElement.dataset.safety === "active");
    safetyButton.addEventListener("click", () => {
      setSafetyMode(document.documentElement.dataset.safety !== "active");
    });
    window.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        typed = "";
        clearTimeout(resetTimer);
        setSafetyMode(false);
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
      const target = event.target;
      if (target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName || "")) return;
      if (event.key.length !== 1) return;
      typed = (typed + event.key.toLowerCase()).slice(-phrase.length);
      clearTimeout(resetTimer);
      resetTimer = setTimeout(() => { typed = ""; }, 2000);
      if (typed === phrase) {
        typed = "";
        clearTimeout(resetTimer);
        setSafetyMode(true);
      }
    });
  }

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
