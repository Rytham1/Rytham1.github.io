const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* Hero: type each line, erase it, then finish on the first one. */
async function typeHero(el) {
  const lines = JSON.parse(el.dataset.lines);
  if (calm) { el.textContent = lines[0]; return; }
  el.textContent = "";
  await wait(500);
  for (const line of [...lines, lines[0]]) {
    for (let i = 1; i <= line.length; i++) { el.textContent = line.slice(0, i); await wait(55); }
    if (line === lines[0] && el.dataset.started) return;
    el.dataset.started = "1";
    await wait(1700);
    for (let i = line.length; i >= 0; i--) { el.textContent = line.slice(0, i); await wait(24); }
    await wait(250);
  }
}
const hero = document.querySelector("[data-lines]");
if (hero) typeHero(hero);

/* Section headings type themselves in when they scroll into view. */
if (!calm && "IntersectionObserver" in window) {
  const seen = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      seen.unobserve(target);
      target.querySelectorAll(".ch").forEach((c, i) => setTimeout(() => c.classList.add("on"), 45 * i));
    }
  }, { threshold: 0.4 });
  document.querySelectorAll(".type-in").forEach((h) => {
    const text = h.textContent.trim();
    const label = Object.assign(document.createElement("span"), { className: "sr-only", textContent: text });
    const shown = document.createElement("span");
    shown.setAttribute("aria-hidden", "true");
    text.split(/(\s+)/).forEach((word) => {
      if (!word.trim()) { shown.append(" "); return; }
      const w = document.createElement("span");
      w.style.display = "inline-block";
      for (const c of word) w.append(Object.assign(document.createElement("span"), { className: "ch", textContent: c }));
      shown.append(w);
    });
    h.replaceChildren(label, shown);
    seen.observe(h);
  });
}

/* Boids: each fish separates from, aligns with and moves toward its neighbours.
   The pointer is the shark. */
const canvas = document.querySelector("#boids");
if (canvas) {
  const ctx = canvas.getContext("2d");
  const colors = ["#a08cff", "#6d5bd6", "#4a3fa0", "#ffa63d"];
  const shark = { x: -9999, y: -9999 };
  let W, H, fish = [], frame = 0;

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const oldW = W, oldH = H;
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.round(Math.min(130, Math.max(36, (W * H) / 8500)));
    if (oldW) fish.forEach((f) => { f.x *= W / oldW; f.y *= H / oldH; });
    while (fish.length < count) {
      const a = Math.random() * Math.PI * 2;
      fish.push({ x: Math.random() * W, y: Math.random() * H, vx: Math.cos(a), vy: Math.sin(a),
        size: 5 + Math.random() * 5, color: colors[Math.random() < 0.12 ? 3 : Math.floor(Math.random() * 3)] });
    }
    fish.length = count;
    draw();
  }

  function step() {
    for (const f of fish) {
      let n = 0, ax = 0, ay = 0, cx = 0, cy = 0, sx = 0, sy = 0;
      for (const o of fish) {
        if (o === f) continue;
        const dx = o.x - f.x, dy = o.y - f.y, d2 = dx * dx + dy * dy;
        if (d2 > 4900) continue;
        n++; ax += o.vx; ay += o.vy; cx += dx; cy += dy;
        if (d2 < 484) { sx -= dx; sy -= dy; }
      }
      if (n) {
        f.vx += (ax / n - f.vx) * 0.05 + (cx / n) * 0.0006 + sx * 0.004;
        f.vy += (ay / n - f.vy) * 0.05 + (cy / n) * 0.0006 + sy * 0.004;
      }
      const dx = f.x - shark.x, dy = f.y - shark.y, d = Math.hypot(dx, dy) || 1;
      const scared = d < 150;
      if (scared) { f.vx += (dx / d) * 0.45; f.vy += (dy / d) * 0.45; }
      const speed = Math.hypot(f.vx, f.vy) || 1, max = scared ? 4.5 : 1.5;
      const target = speed > max ? speed + (max - speed) * 0.1 : Math.max(speed, 0.8);
      f.vx *= target / speed; f.vy *= target / speed;
      f.x = (f.x + f.vx + W + 20) % (W + 20);
      f.y = (f.y + f.vy + H + 20) % (H + 20);
    }
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    for (const f of fish) {
      const s = f.size;
      ctx.save();
      ctx.translate(f.x - 10, f.y - 10);
      ctx.rotate(Math.atan2(f.vy, f.vx));
      // Keep fish faint behind the text, bright in open water.
      ctx.globalAlpha = W < 800 ? 0.3 : 0.25 + 0.75 * Math.min(1, Math.max(0, (f.x / W - 0.45) * 4));
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.moveTo(s * 1.4, 0);
      ctx.quadraticCurveTo(0, -s * 0.8, -s, 0);
      ctx.lineTo(-s * 1.8, -s * 0.6);
      ctx.lineTo(-s * 1.8, s * 0.6);
      ctx.lineTo(-s, 0);
      ctx.quadraticCurveTo(0, s * 0.8, s * 1.4, 0);
      ctx.fill();
      ctx.restore();
    }
  }

  function loop() { step(); draw(); frame = requestAnimationFrame(loop); }
  addEventListener("resize", resize);
  resize();

  if (!calm) {
    const area = canvas.parentElement;
    const move = (e) => { const r = canvas.getBoundingClientRect(); shark.x = e.clientX - r.left; shark.y = e.clientY - r.top; };
    const leave = () => { shark.x = shark.y = -9999; };
    area.addEventListener("pointermove", move);
    area.addEventListener("pointerdown", move);
    area.addEventListener("pointerleave", leave);
    area.addEventListener("pointercancel", leave);
    // Only animate while the hero is on screen.
    new IntersectionObserver(([e]) => {
      cancelAnimationFrame(frame);
      if (e.isIntersecting) loop();
    }).observe(canvas);
  }
}
