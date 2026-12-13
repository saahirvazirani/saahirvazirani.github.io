(() => {
  const $ = selector => document.querySelector(selector);
  if ($(".guide").hidden) return; // The hunt needs the guide dialog for hints and rewards.
  const clues = {
    sky: "What happens if you tap the sun or moon?",
    bells: "Tap the tallest building to play a bell.",
    jersey: "I’m going to need proof that Central Jersey exists.",
  };
  const key = "saahir-campus-v1";
  let saved;
  try { saved = JSON.parse(localStorage.getItem(key)); } catch { /* Session only. */ }
  const prior = Array.isArray(saved?.found) ? saved.found : [];
  const found = new Set(Object.keys(clues).filter(id => prior.includes(id)));
  const complete = () => found.size === Object.keys(clues).length;
  let suited = complete() && saved?.suited === true;
  const hint = $(".helper-secret-hint");
  const defaultHint = hint.textContent;
  const costume = $(".costume");

  function refresh() {
    $(".progress").textContent = found.size + " / 3 secrets found";
    $(".clue").hidden = complete();
    costume.hidden = !complete();
    costume.setAttribute("aria-pressed", String(suited));
    $(".guide").classList.toggle("suited", suited);
    hint.textContent = defaultHint;
  }
  function save() {
    refresh();
    try { localStorage.setItem(key, JSON.stringify({ found: [...found], suited })); } catch { /* Session only. */ }
  }
  let reset;
  function discover(id, message) {
    if (!found.has(id)) {
      found.add(id);
      suited = complete();
      save();
      message = suited ? "Tiger suit unlocked!" : message + " · " + found.size + "/3";
    }
    $(".discovery").textContent = message;
    const bubble = $(".guide span");
    bubble.dataset.message = message;
    clearTimeout(reset);
    reset = setTimeout(() => { delete bubble.dataset.message; }, 2600);
  }
  $(".clue").addEventListener("click", () => {
    hint.textContent = clues[Object.keys(clues).find(id => !found.has(id))];
  });
  costume.addEventListener("click", () => {
    suited = !suited;
    save();
  });

  const sky = $(".sky");
  const theme = $(".theme-toggle");
  function labelSky() {
    sky.title = document.documentElement.dataset.theme === "light" ? "Set the sun" : "Bring back the sun";
    sky.setAttribute("aria-label", sky.title);
  }
  new MutationObserver(labelSky).observe(document.documentElement, { attributeFilter: ["data-theme"] });
  labelSky();
  sky.addEventListener("click", () => {
    theme.click();
    discover("sky", document.documentElement.dataset.theme === "light" ? "Good morning!" : "Night shift!");
  });

  const jersey = document.createElement("button");
  jersey.type = "button";
  jersey.className = "jersey-proof";
  jersey.textContent = $(".jersey").textContent;
  $(".jersey").replaceWith(jersey);
  jersey.addEventListener("click", () => {
    const expanded = jersey.textContent === "it exists";
    jersey.textContent = expanded ? "Exhibit A: I’m from there" : "it exists";
    discover("jersey", "Case closed.");
  });

  // A short pentatonic phrase, one bell strike per deliberate press.
  const notes = [523.25, 659.25, 783.99, 880, 783.99, 659.25, 587.33, 523.25];
  let audio, strike = 0, fade;
  function ring(frequency) {
    if (!window.AudioContext) return;
    audio ??= new AudioContext();
    if (audio.state === "suspended") audio.resume().catch(() => {});
    const start = audio.currentTime;
    for (const [ratio, volume] of [[1, .07], [2.01, .018], [3.03, .009]]) {
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      tone.frequency.value = frequency * ratio;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(volume, start + .008);
      gain.gain.exponentialRampToValueAtTime(.0001, start + 1.1);
      tone.connect(gain).connect(audio.destination);
      tone.start(start);
      tone.stop(start + 1.12);
    }
  }
  const chime = $(".chime");
  $(".bells").addEventListener("click", () => {
    const index = strike++ % notes.length;
    discover("bells", "Ding! " + "♪".repeat(1 + index % 3));
    chime.textContent = index % 2 ? "♫" : "♪";
    clearTimeout(fade);
    fade = setTimeout(() => { chime.textContent = ""; }, 900);
    try { ring(notes[index]); } catch { /* The visual bell works without audio. */ }
  });
  refresh();
  for (const selector of [".sky", ".bells", ".hunt"]) $(selector).hidden = false;
})();
