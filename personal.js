(() => {
  const travel = document.querySelector("#travel");
  const media = document.querySelector("#media");
  if (!travel || !media) return;

  function setupFilters(root, update) {
    const group = root.querySelector(".shelf-filters");
    group.hidden = false;
    group.addEventListener("click", event => {
      const button = event.target.closest("button[data-filter]");
      if (!button) return;
      for (const peer of group.querySelectorAll("button")) peer.setAttribute("aria-pressed", String(peer === button));
      update(button.dataset.filter);
    });
    return () => {
      for (const [i, peer] of [...group.querySelectorAll("button")].entries()) peer.setAttribute("aria-pressed", String(i === 0));
    };
  }
  const map = travel.querySelector(".travel-map");
  const places = [...travel.querySelectorAll(".place")].map(place => {
    const button = document.createElement("button");
    button.className = place.className;
    button.type = "button";
    button.dataset.region = place.dataset.region;
    button.dataset.code = place.dataset.code;
    button.setAttribute("aria-pressed", "false");
    button.append(...place.childNodes);
    place.replaceWith(button);
    return button;
  });
  const pins = [...map.querySelectorAll("[data-pin]")];
  const regions = {
    All: "-180 -84 360 168",
    Europe: "-17 -63 56 33",
    Asia: "40 -58 115 64",
    Americas: "-169 -72 125 88",
    Caribbean: "-92 -31 48 24",
  };
  const travelStatus = travel.querySelector(".travel-status");
  setupFilters(travel, region => {
    map.setAttribute("viewBox", regions[region]);
    for (const place of places) {
      place.hidden = region !== "All" && place.dataset.region !== region;
      place.setAttribute("aria-pressed", "false");
    }
    for (const pin of pins) {
      pin.classList.remove("selected");
      pin.hidden = region !== "All" && pin.dataset.region !== region;
    }
    travelStatus.textContent = region === "All" ? places.length + " countries, one growing collection." : places.filter(place => !place.hidden).length + " countries in " + region + ".";
  });
  for (const place of places) place.addEventListener("click", () => {
    for (const peer of places) peer.setAttribute("aria-pressed", String(peer === place));
    for (const pin of pins) pin.classList.toggle("selected", pin.dataset.pin === place.dataset.code);
    travelStatus.textContent = place.querySelector(".place-name").textContent.trim() + " · " + place.dataset.region;
  });

  const searchable = text => text.normalize("NFKD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase();
  const input = media.querySelector("input");
  const select = media.querySelector("select");
  const items = [...media.querySelectorAll(".media-item")];
  const shuffle = media.querySelector(".shelf-shuffle");
  const clear = media.querySelector(".shelf-clear");
  const count = media.querySelector(".media-count");
  const empty = media.querySelector(".shelf-empty");
  let kind = "All", last;
  function update() {
    const terms = searchable(input.value).trim().split(/\s+/).filter(Boolean);
    for (const item of items) {
      item.hidden = (kind !== "All" && item.dataset.kind !== kind) ||
        (select.value && select.value !== item.dataset.status) ||
        !terms.every(term => searchable(item.textContent).includes(term));
    }
    const total = items.filter(item => !item.hidden).length;
    count.textContent = total + (total === 1 ? " item" : " items");
    empty.hidden = total !== 0;
    shuffle.disabled = total === 0;
    clear.hidden = !input.value && !select.value && kind === "All";
  }
  const resetFilters = setupFilters(media, value => { kind = value; update(); });
  function reset() {
    input.value = "";
    select.value = "";
    kind = "All";
    resetFilters();
    update();
  }
  clear.addEventListener("click", reset);
  input.addEventListener("input", update);
  select.addEventListener("change", update);
  shuffle.addEventListener("click", () => {
    const visible = items.filter(item => !item.hidden);
    const choices = visible.length > 1 ? visible.filter(item => item !== last) : visible;
    if (!choices.length) return;
    const chosen = choices[Math.floor(Math.random() * choices.length)];
    for (const item of items) item.classList.remove("picked");
    chosen.classList.add("picked");
    chosen.open = true;
    last = chosen;
    chosen.scrollIntoView({ block: "center" });
    chosen.querySelector("summary").focus({ preventScroll: true });
    count.textContent = "Picked “" + chosen.querySelector(".media-title").firstChild.textContent + "”.";
  });
  function revealItem() {
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    const target = items.find(item => item.id === id);
    if (!target) return;
    reset();
    target.open = true;
    target.scrollIntoView({ block: "center" });
  }
  window.addEventListener("hashchange", revealItem);
  for (const control of media.querySelectorAll(".shelf-tools,.shelf-state-filter")) control.hidden = false;
  update();
  revealItem();
})();
