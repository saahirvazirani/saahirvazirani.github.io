(() => {
  const guide = document.querySelector(".guide");
  const dialog = document.querySelector("#directory");
  if (!guide || !dialog?.showModal) return;

  const input = dialog.querySelector("input");
  const results = dialog.querySelector(".matches");
  const status = dialog.querySelector('[role="status"]');
  const catalog = [];
  function add(title, href, text = "") {
    catalog.push({ title, href, keywords: (title + " " + text).toLowerCase() });
  }
  for (const [id, title] of [
    ["research", "Research and projects"], ["work", "Experience and advocacy"],
    ["about", "Interests, education and honors"], ["writing", "Recent writing"],
    ["contact", "Get in touch"], ["travel", "Places I’ve been"], ["media", "My media shelf"],
  ]) {
    add(title, "#" + id, ["about", "contact"].includes(id) ? document.getElementById(id).textContent : "");
  }
  for (const item of document.querySelectorAll("details[id]")) {
    add(item.querySelector("summary").textContent, "#" + item.id, item.textContent);
  }
  for (const link of document.querySelectorAll("#writing h3 a")) {
    add(link.textContent, link.getAttribute("href"), link.closest("article").textContent);
  }

  const picks = [
    ["Does a model behave the same on another provider?", "#triage"],
    ["Can a model forget what it learned?", "#unlearning"],
    ["What took Saahir to a bill signing?", "#a4015"],
    ["Can AI keep up with professionals?", "#spar-project"],
    ["How do you spot a sleeper agent?", "#sleeper-agents"],
    ["What did Saahir do in the New Jersey youth senate?", "#youth-government"],
  ];
  let deck = [];
  let lastPick;
  function render(items, label) {
    status.textContent = label;
    results.replaceChildren(...items.map(({ title, href }) => {
      const link = document.createElement("a");
      link.href = href;
      link.textContent = title;
      return link;
    }));
    results.scrollTop = 0;
  }
  function toggleOverclock() {
    const active = guide.classList.toggle("overclock");
    guide.querySelector("span").textContent = active ? "Explore with ULTRON" : "Explore with Byte";
    guide.setAttribute("aria-label", guide.querySelector("span").textContent);
    dialog.querySelector("h2").textContent = active ? "ULTRON’s guide" : "Byte’s guide";
  }
  function search() {
    const query = input.value.trim().toLowerCase();
    if (!query) return render(catalog.slice(0, 5), "Where to?");
    if (query === "ultron") return render([], "Secret code found. Press Enter to switch modes.");
    const words = query.split(/\s+/);
    const matches = catalog.filter(item => words.every(word => item.keywords.includes(word)));
    render(matches, matches.length ? matches.length + (matches.length === 1 ? " result" : " results") : "No matches. Try “policy” or “SPAR”.");
  }
  dialog.querySelector(".shuffle").addEventListener("click", () => {
    if (!deck.length) deck = [...picks];
    const choices = deck.filter(pick => pick !== lastPick);
    lastPick = choices[Math.floor(Math.random() * choices.length)];
    deck.splice(deck.indexOf(lastPick), 1);
    const [title, href] = lastPick;
    input.value = "";
    render([{ title, href }], "Your next stop");
  });
  function openGuide() {
    input.value = "";
    search();
    dialog.showModal();
  }
  guide.hidden = false;
  guide.addEventListener("click", openGuide);
  dialog.querySelector(".close-guide").addEventListener("click", () => dialog.close());
  input.addEventListener("input", search);
  input.addEventListener("keydown", event => {
    if (event.key !== "Enter" || event.isComposing) return;
    if (input.value.trim().toLowerCase() === "ultron") {
      toggleOverclock();
      dialog.close();
    } else {
      results.firstElementChild?.click();
    }
  });
  results.addEventListener("click", event => {
    if (event.target.closest("a")) dialog.close();
  });

  let typed = "", timer;
  window.addEventListener("keydown", event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing ||
        event.target.isContentEditable || event.target.closest("input,textarea,select")) return;
    if (event.key === "/" && !dialog.open) {
      event.preventDefault();
      openGuide();
    }
    if (event.key.length !== 1) return;
    typed = (typed + event.key.toLowerCase()).slice(-9);
    clearTimeout(timer);
    timer = setTimeout(() => { typed = ""; }, 2000);
    if (typed.endsWith("ultron")) {
      toggleOverclock();
      typed = "";
    } else if (typed === "ai safety" && !dialog.open) {
      openGuide();
      input.value = "AI safety";
      search();
      typed = "";
    }
  });
})();
