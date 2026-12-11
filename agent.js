(() => {
  const trigger = document.querySelector(".safety-toggle");
  if (!trigger) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let active = false, canvas, ctx, controls, status, grid, planner;
  let position = { x: 24, y: 120 }, destination = { x: 100, y: 120 };
  let route = [], trail = [], frame = 0, last = 0, timer = 0, typed = "";
  let rebuildTimer = 0, planTimer = 0, generation = 0;
  const scriptUrl = document.currentScript.src;

  function measure() {
    if (!active) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(innerWidth * ratio);
    canvas.height = Math.round(innerHeight * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const rects = [];
    const walker = document.createTreeWalker(document.querySelector("main"), NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (!node.textContent.trim() || !node.parentElement.getClientRects().length) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) {
        if (r.bottom > 0 && r.top < innerHeight) rects.push(r);
      }
    }
    for (const el of document.querySelectorAll("button,summary,nav,.agent-controls")) {
      for (const r of el.getClientRects()) if (r.bottom > 0 && r.top < innerHeight) rects.push(r);
    }
    grid = planner.makeGrid(rects, innerWidth, innerHeight, 16, 14000, 10);
    trail = [];
    plan();
  }

  function plan() {
    if (!active || !grid) return;
    route = planner.findPath(grid, position, destination);
    if (route.length) position = { ...route.shift() };
    draw();
    start();
  }

  function scheduleMeasure() {
    if (!active) return;
    clearTimeout(rebuildTimer);
    cancelAnimationFrame(frame);
    frame = 0;
    rebuildTimer = setTimeout(measure, 100);
  }

  function draw() {
    if (!active) return;
    const colors = getComputedStyle(document.documentElement);
    const blue = colors.getPropertyValue("--accent").trim();
    const paper = colors.getPropertyValue("--paper").trim();
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.strokeStyle = blue;
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = .35;
    ctx.setLineDash([3, 6]);
    ctx.beginPath();
    ctx.moveTo(position.x, position.y);
    for (const p of route) ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = .55;
    ctx.beginPath();
    trail.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.stroke();
    ctx.globalAlpha = 1;
    // A small creature with a rounded body, antenna, and two eyes.
    ctx.fillStyle = blue;
    ctx.beginPath();
    ctx.roundRect(position.x - 8, position.y - 7, 16, 14, 5);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(position.x, position.y - 7);
    ctx.lineTo(position.x + 2, position.y - 12);
    ctx.stroke();
    ctx.fillStyle = paper;
    ctx.fillRect(position.x - 4, position.y - 3, 2, 4);
    ctx.fillRect(position.x + 2, position.y - 3, 2, 4);
    canvas.dataset.position = JSON.stringify({ x: Math.round(position.x), y: Math.round(position.y) });
    canvas.dataset.routeLength = String(route.length);
  }

  function tick(time) {
    frame = 0;
    if (!active || reduced.matches || document.hidden) return;
    if (time - last >= 32) {
      const distance = Math.min(time - last, 60) * .11;
      last = time;
      let remaining = distance;
      while (route.length && remaining > 0) {
        const p = route[0], dx = p.x - position.x, dy = p.y - position.y;
        const length = Math.hypot(dx, dy);
        if (length <= remaining) { position = { ...p }; route.shift(); remaining -= length; }
        else { position.x += dx / length * remaining; position.y += dy / length * remaining; remaining = 0; }
      }
      trail.push({ ...position });
      if (trail.length > 100) trail.shift();
      draw();
    }
    if (route.length) frame = requestAnimationFrame(tick);
  }

  function start() {
    if (!frame && active && !reduced.matches && !document.hidden && route.length) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  function stop() {
    active = false;
    generation++;
    cancelAnimationFrame(frame);
    clearTimeout(rebuildTimer);
    clearTimeout(planTimer);
    frame = 0;
    canvas?.remove();
    controls?.remove();
    delete document.documentElement.dataset.safety;
    trigger.textContent = "Explore AI safety mode";
    trigger.setAttribute("aria-pressed", "false");
  }

  async function activate() {
    const ticket = ++generation;
    try { planner = await import(new URL("./agent-path.mjs", scriptUrl)); }
    catch { trigger.textContent = "Agent unavailable — try again"; return; }
    if (ticket !== generation) return;
    active = true;
    document.documentElement.dataset.safety = "active";
    trigger.textContent = "Stop exploring";
    trigger.setAttribute("aria-pressed", "true");
    canvas = document.createElement("canvas");
    canvas.className = "agent-canvas";
    canvas.setAttribute("aria-hidden", "true");
    ctx = canvas.getContext("2d");
    if (!ctx) { stop(); return; }
    controls = document.createElement("aside");
    controls.className = "agent-controls";
    controls.setAttribute("aria-label", "Page explorer controls");
    status = document.createElement("p");
    status.className = "agent-status";
    status.setAttribute("role", "status");
    status.textContent = "A little page explorer. Move your cursor or tap empty space. Focus Stop and use arrow keys to guide it. Escape to exit.";
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Stop explorer";
    button.addEventListener("click", () => { stop(); trigger.focus({ preventScroll: true }); });
    const help = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = "Guide explorer";
    help.append(summary, status);
    controls.append(help, button);
    document.body.append(canvas, controls);
    position = { x: 24, y: Math.min(120, innerHeight / 2) };
    destination = { x: innerWidth - 24, y: Math.min(innerHeight - 40, 250) };
    measure();
  }

  trigger.hidden = false;
  trigger.addEventListener("click", () => active ? stop() : activate());
  window.addEventListener("pointermove", event => {
    if (!active || event.pointerType === "touch") return;
    destination = { x: event.clientX, y: event.clientY };
    if (!planTimer) planTimer = setTimeout(() => { planTimer = 0; plan(); }, 100);
  }, { passive: true });
  window.addEventListener("pointerdown", event => {
    if (!active || event.target.closest("a,button,summary,input,textarea,select")) return;
    destination = { x: event.clientX, y: event.clientY };
    plan();
  }, { passive: true });
  window.addEventListener("keydown", event => {
    if (event.key === "Escape") { typed = ""; clearTimeout(timer); stop(); return; }
    if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing || event.target.isContentEditable || event.target.closest("input,textarea,select")) return;
    const shifts = { ArrowLeft: [-80, 0], ArrowRight: [80, 0], ArrowUp: [0, -80], ArrowDown: [0, 80] };
    if (active && shifts[event.key] && (event.target === document.body || event.target === trigger || controls.contains(event.target))) {
      event.preventDefault();
      const [dx, dy] = shifts[event.key];
      destination = { x: Math.max(0, Math.min(innerWidth, position.x + dx)), y: Math.max(0, Math.min(innerHeight, position.y + dy)) };
      plan();
    }
    if (event.key.length !== 1) return;
    typed = (typed + event.key.toLowerCase()).slice(-9);
    clearTimeout(timer);
    timer = setTimeout(() => { typed = ""; }, 2000);
    if (typed === "ai safety") { typed = ""; if (!active) activate(); }
  });
  window.addEventListener("resize", scheduleMeasure);
  window.addEventListener("scroll", scheduleMeasure, { passive: true });
  document.addEventListener("toggle", scheduleMeasure, true);
  document.addEventListener("visibilitychange", () => {
    cancelAnimationFrame(frame); frame = 0;
    if (!document.hidden) start();
  });
  reduced.addEventListener("change", () => { cancelAnimationFrame(frame); frame = 0; draw(); start(); });
  new MutationObserver(() => { if (active) draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  document.fonts.ready.then(scheduleMeasure);
})();
