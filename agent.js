(() => {
  const trigger = document.querySelector(".safety-toggle");
  if (!trigger) return;
  const secretHint = document.querySelector(".helper-secret-hint");
  const scriptUrl = document.currentScript.src;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let active = false, generation = 0, canvas, ctx, panel, bubble, motion, grab, note;
  let dragging = false, overclock = false, dragStart, dragOffset, reactionUntil = 0, dismissTimer, modeTimer, noteIndex = 0;
  let delivery = null;
  let state = { x: 26, y: 130, vx: 0, vy: 0 };
  let target = { x: 26, y: 130 }, pointer = { x: 0, y: 0 };
  let frame = 0, last = 0, typed = "", typeTimer;
  let blue, idle = 0;

  function colors() {
    const css = getComputedStyle(document.documentElement);
    blue = css.getPropertyValue("--accent").trim();
  }
  function pointerTarget() {
    const page = document.querySelector(".page").getBoundingClientRect();
    return motion.targetForPointer(pointer, page, { width: innerWidth, height: innerHeight });
  }
  function resize() {
    if (!active) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    state = motion.clampState(state, { width: innerWidth, height: innerHeight });
    if(note) {
      if(document.querySelector(".page").getBoundingClientRect().left>=210)note.dataset.docked="true";
      else delete note.dataset.docked;
    }
    target = delivery ? deliveryTarget() : pointerTarget();
    draw();
  }
  function draw() {
    if (!active) return;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.fillStyle = blue; ctx.strokeStyle = blue; ctx.lineWidth = 1.5;
    const moving = Math.hypot(state.vx, state.vy) > 8;
    const bob = reduced.matches || !moving ? 0 : Math.sin(idle * .012) * 1.5;
    const x = state.x, y = state.y + bob;
    const attentive = Math.hypot(pointer.x - x, pointer.y - y) < 180;
    const playful = dragging || performance.now() < reactionUntil || attentive;
    const modeColor = overclock ? "#ff5868" : blue;
    if (overclock) {
      ctx.save(); ctx.translate(x, y);
      if (!reduced.matches) ctx.rotate(idle * .0007);
      ctx.strokeStyle = modeColor; ctx.globalAlpha = .68; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(0, 0, 35, 48, Math.PI / 5, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1; ctx.fillStyle = modeColor;
      ctx.beginPath(); ctx.arc(0, -48, 2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.save(); ctx.translate(x, y); ctx.scale(1.6, 1.6);
    if (dragging && !reduced.matches) ctx.rotate(Math.sin(performance.now() * .015) * .04);
    // Keep the robot's details aligned with the active site theme.
    const metal = ctx.createLinearGradient(-14, -16, 14, 16);
    metal.addColorStop(0, overclock ? "#ffd9dc" : "#e6edf7");
    metal.addColorStop(.5, overclock ? "#9a4650" : "#94a4bb");
    metal.addColorStop(1, overclock ? "#3d1c24" : "#53647e");
    ctx.fillStyle = metal; ctx.strokeStyle = overclock ? "#9a4650" : "#60718b";
    ctx.beginPath(); ctx.roundRect(-9, 11, 18, 14, 5); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(-14, -15, 28, 29, 10); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-14,-7);ctx.lineTo(-18,-14);ctx.lineTo(-17,6);ctx.lineTo(-13,10);
    ctx.moveTo(14,-7);ctx.lineTo(18,-14);ctx.lineTo(17,6);ctx.lineTo(13,10);ctx.stroke();
    ctx.beginPath();ctx.moveTo(-5,-15);ctx.lineTo(0,-9);ctx.lineTo(5,-15);ctx.stroke();
    const lookX = Math.max(-1.5, Math.min(1.5, (pointer.x - x) / 100));
    const lookY = Math.max(-1, Math.min(1, (pointer.y - y) / 100));
    ctx.fillStyle = modeColor; ctx.shadowColor = modeColor; ctx.shadowBlur = overclock ? 10 : 0;
    const blink = !overclock && !playful && idle % 5200 > 5050;
    const eyeHeight = overclock ? 2.2 : blink ? .6 : playful ? 4.5 : 3.5;
    ctx.beginPath();ctx.ellipse(-6+lookX,-3+lookY,4.5,eyeHeight, .2,0,Math.PI*2);ctx.fill();
    ctx.beginPath();ctx.ellipse(6+lookX,-3+lookY,4.5,eyeHeight,-.2,0,Math.PI*2);ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = modeColor;
    ctx.beginPath();ctx.moveTo(-5,5);ctx.quadraticCurveTo(0,overclock?2.5:playful?12:9,5,5);ctx.stroke();
    ctx.fillStyle = modeColor;ctx.beginPath();ctx.arc(0,17,2.5,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle = "#94a4bb";
    ctx.beginPath();
    ctx.moveTo(-5,25);ctx.lineTo(-7,29);ctx.moveTo(5,25);ctx.lineTo(7,29);
    ctx.moveTo(-9,15);ctx.lineTo(-15,playful||overclock?3:22);ctx.moveTo(9,15);ctx.lineTo(15,playful||overclock?3:22);
    ctx.stroke();
    ctx.restore();
    if(delivery) {
      const r=note.getBoundingClientRect();
      const progress=delivery.dropStart ? Math.min(1,(performance.now()-delivery.dropStart)/450) : 0;
      const px=state.x+27+(r.left+24-state.x-27)*progress;
      const py=state.y+19+(r.top+12-state.y-19)*progress;
      ctx.save();ctx.translate(px,py);ctx.rotate((1-progress)*-.18);
      ctx.fillStyle="#fff6d8";ctx.strokeStyle="#b7a783";ctx.lineWidth=1;
      ctx.beginPath();ctx.roundRect(-11,-14,22,28,2);ctx.fill();ctx.stroke();
      ctx.beginPath();for(let row=-6;row<8;row+=5){ctx.moveTo(-6,row);ctx.lineTo(6,row);}ctx.stroke();ctx.restore();
    }
    if (grab) grab.style.transform = `translate(${state.x-36}px,${state.y-32}px)`;
    canvas.dataset.position = JSON.stringify({ x: state.x, y: state.y });
    canvas.dataset.mode = overclock ? "ultron" : "helper";
    canvas.dataset.behavior = dragging ? "dragging" : delivery ? (delivery.dropStart?"dropping":"carrying") : moving ? "following" : attentive ? "noticing" : "waiting";
  }
  function tick(time) {
    frame = 0;
    if (!active || document.hidden || reduced.matches) return;
    const dt = Math.min((time - last) / 1000, .05);
    last = time; idle = time;
    if (!dragging) state = motion.advance(state, target, dt);
    if(delivery && !dragging) {
      if(!delivery.dropStart && Math.hypot(state.x-target.x,state.y-target.y)<5 && Math.hypot(state.vx,state.vy)<18)delivery.dropStart=time;
      if(delivery.dropStart && time-delivery.dropStart>=450)finishDelivery();
    }
    draw();
    frame = requestAnimationFrame(tick);
  }
  function resume() {
    cancelAnimationFrame(frame); frame = 0;
    if (!active) return;
    if(reduced.matches && delivery)finishDelivery();
    colors(); draw();
    if (!document.hidden && !reduced.matches) { last = performance.now(); frame = requestAnimationFrame(tick); }
  }
  function stop() {
    generation++; active = false; cancelAnimationFrame(frame); frame = 0;
    clearTimeout(dismissTimer); clearTimeout(modeTimer); dragging = false; overclock = false; delivery=null;
    canvas?.remove(); panel?.remove(); grab?.remove(); note?.remove();
    delete document.documentElement.dataset.safety;
    trigger.textContent = "Meet the little helper"; trigger.setAttribute("aria-pressed", "false");
  }
  function updateModeLabel() {
    if (grab) grab.setAttribute("aria-label", overclock
      ? "ULTRON mode active: drag to move, click for a note, or use arrow keys"
      : "Little robot: drag to move, click for a note, or use arrow keys");
  }
  function announceMode() {
    if (!bubble) return;
    clearTimeout(modeTimer);
    bubble.textContent = overclock ? "ULTRON mode on" : "Helper mode";
    bubble.hidden = false;
    modeTimer = setTimeout(() => { if (bubble) bubble.hidden = true; }, 2600);
  }
  function setOverclock(enabled) {
    overclock = enabled;
    reactionUntil = performance.now() + 1500;
    updateModeLabel();
    if (active) {
      announceMode();
      draw();
    }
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
    grab = document.createElement("button"); grab.type = "button"; grab.className = "helper-grab";
    updateModeLabel();
    grab.addEventListener("pointerdown", e => {
      e.preventDefault(); dragging = true; dragStart = { x:e.clientX, y:e.clientY };
      dragOffset = { x:state.x-e.clientX,y:state.y-e.clientY };
      grab.setPointerCapture(e.pointerId); state.vx=state.vy=0; if(delivery)delivery.dropStart=0; reactionUntil=performance.now()+1200;
      draw();
    });
    grab.addEventListener("pointermove", e => {
      if (!dragging) return;
      state.x=Math.max(36,Math.min(innerWidth-36,e.clientX+dragOffset.x));
      state.y=Math.max(32,Math.min(innerHeight-52,e.clientY+dragOffset.y)); draw();
    });
    const release = e => {
      if (!dragging) return;
      dragging=false; target=delivery?deliveryTarget():{x:state.x,y:state.y};
      reactionUntil=performance.now()+1600;
      if (Math.hypot(e.clientX-dragStart.x,e.clientY-dragStart.y)<5) deliverNote();
      draw();
    };
    grab.addEventListener("pointerup",release);
    grab.addEventListener("pointercancel",()=>{dragging=false;target=delivery?deliveryTarget():{x:state.x,y:state.y};});
    grab.addEventListener("keydown",e=>{
      const delta={ArrowLeft:[-20,0],ArrowRight:[20,0],ArrowUp:[0,-20],ArrowDown:[0,20]}[e.key];
      if(delta){e.preventDefault();if(delivery){delivery=null;note?.remove();}target={x:Math.max(36,Math.min(innerWidth-36,state.x+delta[0])),y:Math.max(54,Math.min(innerHeight-60,state.y+delta[1]))};if(reduced.matches){state={...target,vx:0,vy:0};draw();}}
      if(e.key==="Enter"||e.key===" "){e.preventDefault();reactionUntil=performance.now()+1600;deliverNote();draw();}
    });
    panel = document.createElement("aside"); panel.className = "agent-controls";
    panel.setAttribute("aria-label", "Little helper");
    bubble = document.createElement("p"); bubble.className = "agent-status"; bubble.setAttribute("role", "status");
    bubble.hidden = true;
    const hint = document.createElement("button"); hint.textContent = "A hint?"; hint.type = "button";
    hint.addEventListener("click", deliverNote);
    const home = document.createElement("button"); home.textContent = "Send home"; home.type = "button";
    home.addEventListener("click", () => { stop(); trigger.focus({ preventScroll: true }); });
    panel.append(bubble, hint, home); document.body.append(canvas, grab, panel);
    target = pointerTarget(); state = { ...target, vx: 0, vy: 0 };
    resize();
    if (overclock) announceMode();
    resume();
  }
  function deliverNote() {
    if (!active || document.hidden || delivery) return;
    note?.remove(); clearTimeout(dismissTimer);
    const messages=["Extended mode has the rest of Saahir’s research.","Central New Jersey exists. I checked.","A reminder from your tiny robot: take a stretch break.","Looking for something to read? Try the Writing link."];
    note=document.createElement("aside");note.className="helper-note";note.setAttribute("aria-label","A note from the helper");
    const text=document.createElement("p");text.textContent=messages[noteIndex++%messages.length];
    const close=document.createElement("button");close.type="button";close.textContent="Dismiss";close.addEventListener("click",()=>note?.remove());
    note.append(text,close);note.classList.add("awaiting-delivery");
    const margin=document.querySelector(".page").getBoundingClientRect().left;
    if(margin>=210)note.dataset.docked="true";
    if(margin>=210)document.querySelector(".page").append(note);
    else {
      const anchor=[...document.querySelectorAll(".signal-item,.subsection,.latest-post,.intro-links")].find(el=>{const r=el.getBoundingClientRect();return r.top>110&&r.top<innerHeight-190&&r.height>0;});
      if(anchor)anchor.before(note);else document.querySelector(".safety-toggle").after(note);
    }
    delivery={dropStart:0};target=deliveryTarget();
    if(reduced.matches)finishDelivery();
    draw();
  }
  function deliveryTarget(){
    const r=note.getBoundingClientRect();
    return {x:Math.max(36,Math.min(innerWidth-36,r.left+32)),y:Math.max(40,Math.min(innerHeight-60,r.top-50))};
  }
  function finishDelivery(){
    note?.classList.remove("awaiting-delivery");delivery=null;reactionUntil=performance.now()+1200;
    target=pointerTarget();dismissTimer=setTimeout(()=>note?.remove(),14000);
  }
  trigger.textContent = "Meet the little helper"; trigger.hidden = false;
  if (secretHint) secretHint.hidden = false;
  trigger.addEventListener("click", () => active ? stop() : activate());
  function trackPointer(e) {
    if (e.pointerType === "touch" && e.type !== "pointerdown") return;
    pointer = { x: e.clientX, y: e.clientY };
    if (active && !dragging && !delivery) {
      target = pointerTarget();
      if (reduced.matches) {
        state = { ...target, vx: 0, vy: 0 };
        draw();
      }
    }
  }
  window.addEventListener("pointermove", trackPointer, { passive: true });
  window.addEventListener("pointerdown", trackPointer, { passive: true });
  window.addEventListener("keydown", e => {
    if (e.key === "Escape") { typed = ""; stop(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.target.isContentEditable || e.target.closest("input,textarea,select") || e.key.length !== 1) return;
    typed = (typed + e.key.toLowerCase()).slice(-9);
    clearTimeout(typeTimer); typeTimer = setTimeout(() => { typed = ""; }, 2000);
    if (typed === "ultron") {
      typed = "";
      if (active) setOverclock(!overclock);
      else { overclock = true; activate(); }
    } else if (typed === "ai safety") {
      typed = "";
      if (!active) activate();
    }
  });
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", resume);
  document.addEventListener("portfolio-view-change", () => { if (active) target = delivery ? deliveryTarget() : pointerTarget(); });
  window.addEventListener("scroll",()=>{if(active&&delivery){target=deliveryTarget();delivery.dropStart=0;}},{passive:true});
  reduced.addEventListener("change", resume);
  new MutationObserver(resume).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
})();
