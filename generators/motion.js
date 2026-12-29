// Turns marks in the page into one GSAP timeline, which HyperFrames plays frame by frame.
//   --g: NAME AT DUR   one movement     --s: FROM TO   when a scene is seen     --c: [[t,zoom,x,y]...]   camera inside a screen
(() => {
  const root = document.getElementById("root"), tl = gsap.timeline({ paused: true });
  const mark = (e, k) => e.style.getPropertyValue(k).trim(), all = (k) => [...root.querySelectorAll("[style]")].filter((e) => mark(e, k));
  // Headlines move word by word. Words stay whole, so Hebrew and numbers keep their order.
  const words = (e) => { const out = []; const walk = (n) => { for (const c of [...n.childNodes]) if (c.nodeType === 3) { const f = document.createDocumentFragment(); c.textContent.split(/(\s+)/).forEach((w) => { if (!w.trim()) return f.append(w); const s = document.createElement("span"); s.style.display = "inline-block"; s.textContent = w; out.push(s); f.append(s); }); c.replaceWith(f); } else if (c.classList?.contains("num")) out.push(c); else walk(c); }; walk(e); return out; };
  const M = {
    pop: (e, a, d) => tl.fromTo(e, { opacity: 0, scale: 0.55, y: 34 }, { opacity: 1, scale: 1, y: 0, duration: d, ease: "back.out(2.2)" }, a),
    up: (e, a, d) => tl.fromTo(e, { opacity: 0, y: 90 }, { opacity: 1, y: 0, duration: d, ease: "expo.out" }, a),
    fade: (e, a, d) => tl.fromTo(e, { opacity: 0 }, { opacity: 1, duration: d }, a),
    drop: (e, a, d) => tl.fromTo(e, { opacity: 0, y: -190, scale: 0.94 }, { opacity: 1, y: 0, scale: 1, duration: d + 0.1, ease: "back.out(1.6)" }, a),
    slam: (e, a, d) => tl.fromTo(words(e), { opacity: 0, scale: 1.9, yPercent: 35, rotation: -5 }, { opacity: 1, scale: 1, yPercent: 0, rotation: 0, duration: d, ease: "back.out(1.9)", stagger: 0.075 }, a),
    whip: (e, a, d) => tl.fromTo(e, { xPercent: -105, skewX: 12, filter: "blur(18px)" }, { xPercent: 0, skewX: 0, filter: "blur(0px)", duration: d, ease: "power4.out" }, a),
    swipe3d: (e, a, d) => tl.fromTo(e, { transformPerspective: 2200, rotationY: -80, xPercent: -70, opacity: 0 }, { rotationY: 0, xPercent: 0, opacity: 1, duration: d + 0.12, ease: "power3.out" }, a),
    shake: (e, a, d) => tl.to(e, { keyframes: { x: [0, -18, 15, -10, 6, 0], rotation: [0, -0.7, 0.6, -0.3, 0.2, 0] }, duration: d }, a),
    drift: (e, a, d) => tl.fromTo(e, { scale: 1 }, { scale: 1.06, duration: d, ease: "none" }, a),
    grow: (e, a, d) => tl.fromTo(e, { scaleY: 0 }, { scaleY: 1, duration: d, ease: "power3.out", transformOrigin: "50% 100%" }, a),
    pulse: (e, a, d) => tl.to(e, { scale: 1.035, duration: 0.55, ease: "sine.inOut", yoyo: true, repeat: Math.max(1, Math.floor(d / 0.55)) }, a),
  };
  all("--s").forEach((e) => { const [a, b] = mark(e, "--s").split(" ").map(Number); e.style.visibility = a > 0 ? "hidden" : "visible"; if (a > 0) tl.set(e, { visibility: "visible" }, a); if (b) tl.set(e, { visibility: "hidden" }, b); });
  all("--g").forEach((e) => { const [n, a, d] = mark(e, "--g").split(" "); if (+a >= 0) M[n](e, +a, +d); }); // a negative start means: already there in the first frame
  all("--c").forEach((e) => { const m = JSON.parse(mark(e, "--c")); m.slice(1).forEach((k, i) => tl.fromTo(e, { x: m[i][1], y: m[i][2], scale: m[i][3] }, { x: k[1], y: k[2], scale: k[3], duration: k[0] - m[i][0], ease: "power2.inOut", transformOrigin: "0 0", immediateRender: i === 0 }, m[i][0])); });
  root.querySelectorAll("[data-count]").forEach((e) => { const [a, b, s, f, d] = e.dataset.count.split(",").map(Number); e.textContent = a.toFixed(d); const n = { v: a, get value() { return this.v; }, set value(x) { this.v = x; e.textContent = x.toFixed(d); } }; tl.to(n, { value: b, duration: f - s, ease: "power3.out" }, s); });
  tl.to({}, { duration: 0.001 }, +root.dataset.duration - 0.001);
  window.__timelines = window.__timelines || {}; window.__timelines.main = tl;
})();
