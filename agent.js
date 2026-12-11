(() => {
  const trigger = document.querySelector(".safety-toggle");
  if (!trigger) return;
  const scriptUrl = document.currentScript.src;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let active = false, generation = 0, canvas, ctx, panel, bubble, motion;
  let state = { x: 26, y: 130, vx: 0, vy: 0 };
  let target = { x: 26, y: 130 }, pointer = { x: 0, y: 0 };
  let frame = 0, last = 0, nextWander = 0, typed = "", typeTimer;
  let blue, paper, idle = 0;

  function colors() {
    const css = getComputedStyle(document.documentElement);
    blue = css.getPropertyValue("--accent").trim();
    paper = css.getPropertyValue("--paper").trim();
  }
  function marginTarget() {
    const page = document.querySelector(".page").getBoundingClientRect();
    const left = page.left >= 45;
    const right = innerWidth - page.right >= 45;
    const x = left && right ? (state.x > innerWidth / 2 ? (page.right + innerWidth) / 2 : page.left / 2)
      : left ? page.left / 2 : right ? (page.right + innerWidth) / 2 : 16;
    return { x, y: 100 + Math.random() * Math.max(10, innerHeight - 210) };
  }
  function resize() {
    if (!active) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    target = marginTarget();
    // Current position is never reset on scroll, pointer movement, or replanning.
    draw();
  }
  function draw() {
    if (!active) return;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.fillStyle = blue; ctx.strokeStyle = blue; ctx.lineWidth = 1.5;
    const moving = Math.hypot(state.vx, state.vy) > 8;
    const bob = reduced.matches || !moving ? 0 : Math.sin(idle * .012) * 1.5;
    const x = state.x, y = state.y + bob;
    ctx.beginPath(); ctx.roundRect(x - 10, y - 9, 20, 18, 6); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x, y - 9); ctx.lineTo(x + 3, y - 15); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 3, y - 16, 2, 0, Math.PI * 2); ctx.fill();
    const lookX = Math.max(-1.5, Math.min(1.5, (pointer.x - x) / 100));
    const lookY = Math.max(-1, Math.min(1, (pointer.y - y) / 100));
    ctx.fillStyle = paper;
    ctx.fillRect(x - 5 + lookX, y - 4 + lookY, 3, 5);
    ctx.fillRect(x + 2 + lookX, y - 4 + lookY, 3, 5);
    ctx.strokeStyle = blue;
    ctx.beginPath();
    ctx.moveTo(x - 5, y + 9); ctx.lineTo(x - 6, y + 12);
    ctx.moveTo(x + 5, y + 9); ctx.lineTo(x + 6, y + 12);
    ctx.stroke();
    canvas.dataset.position = JSON.stringify({ x: state.x, y: state.y });
    canvas.dataset.behavior = moving ? "strolling" : "watching";
  }
  function tick(time) {
    frame = 0;
    if (!active || document.hidden || reduced.matches) return;
    const dt = Math.min((time - last) / 1000, .05);
    last = time; idle = time;
    if (time > nextWander) {
      target = marginTarget(); nextWander = time + 7000;
    }
    state = motion.advance(state, target, dt);
    draw();
    frame = requestAnimationFrame(tick);
  }
  function resume() {
    cancelAnimationFrame(frame); frame = 0;
    if (!active) return;
    colors(); draw();
    if (!document.hidden && !reduced.matches) { last = performance.now(); frame = requestAnimationFrame(tick); }
  }
  function stop() {
    generation++; active = false; cancelAnimationFrame(frame); frame = 0;
    canvas?.remove(); panel?.remove();
    delete document.documentElement.dataset.safety;
    trigger.textContent = "Meet the little helper"; trigger.setAttribute("aria-pressed", "false");
  }
  async function activate() {
    const ticket = ++generation;
    try { motion = await import(new URL("./helper-motion.mjs", scriptUrl)); }
    catch { trigger.textContent = "Helper unavailable — try again"; return; }
    if (ticket !== generation) return;
    active = true;
    document.documentElement.dataset.safety = "active";
    trigger.textContent = "Send helper home"; trigger.setAttribute("aria-pressed", "true");
    canvas = document.createElement("canvas"); canvas.className = "agent-canvas"; canvas.setAttribute("aria-hidden", "true");
    ctx = canvas.getContext("2d");
    if (!ctx) { stop(); return; }
    panel = document.createElement("aside"); panel.className = "agent-controls";
    panel.setAttribute("aria-label", "Little helper");
    bubble = document.createElement("p"); bubble.className = "agent-status"; bubble.setAttribute("role", "status");
    bubble.hidden = true;
    const hint = document.createElement("button"); hint.textContent = "A hint?"; hint.type = "button";
    const hints = ["Extended mode has the full research and experience record.", "The project titles open their detailed entries.", "You can switch between light and dark at the top."];
    let hintIndex = 0;
    hint.addEventListener("click", () => { bubble.hidden = false; bubble.textContent = hints[hintIndex++ % hints.length]; });
    const home = document.createElement("button"); home.textContent = "Send home"; home.type = "button";
    home.addEventListener("click", () => { stop(); trigger.focus({ preventScroll: true }); });
    panel.append(bubble, hint, home); document.body.append(canvas, panel);
    target = marginTarget(); state = { ...target, vx: 0, vy: 0 };
    pointer = { ...target }; nextWander = performance.now() + 1000;
    resize(); resume();
  }
  trigger.textContent = "Meet the little helper"; trigger.hidden = false;
  trigger.addEventListener("click", () => active ? stop() : activate());
  window.addEventListener("pointermove", e => {
    pointer = { x: e.clientX, y: e.clientY };
    if (active && reduced.matches) draw();
  }, { passive: true });
  window.addEventListener("pointerdown", e => {
    if (!active || e.target.closest("a,button,summary,input,textarea,select")) return;
    const page = document.querySelector(".page").getBoundingClientRect();
    if (e.clientX < page.left - 14 || e.clientX > page.right + 14) {
      target = { x: Math.max(16, Math.min(innerWidth - 16, e.clientX)), y: Math.max(30, Math.min(innerHeight - 30, e.clientY)) };
      nextWander = performance.now() + 8000;
    }
  }, { passive: true });
  window.addEventListener("keydown", e => {
    if (e.key === "Escape") { typed = ""; stop(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.target.isContentEditable || e.target.closest("input,textarea,select") || e.key.length !== 1) return;
    typed = (typed + e.key.toLowerCase()).slice(-9);
    clearTimeout(typeTimer); typeTimer = setTimeout(() => { typed = ""; }, 2000);
    if (typed === "ai safety") { typed = ""; if (!active) activate(); }
  });
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", resume);
  document.addEventListener("portfolio-view-change", () => { if (active) target = marginTarget(); });
  reduced.addEventListener("change", resume);
  new MutationObserver(resume).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
})();
