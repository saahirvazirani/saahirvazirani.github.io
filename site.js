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
