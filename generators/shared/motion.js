// Turns marks in the page into one GSAP timeline, which HyperFrames plays frame by frame.
//   --g: NAME AT DUR    one movement (a start of 0 or less: already there in the first frame)
//   --s: FROM TO        when a scene is seen          --z: [[t,scale,x,y,rotX,rotY]...]   the camera on the phone
//   data-fit="max,min,height"   the largest type that fits      data-chat / data-stack     messages that push each other
// Sizes need the fonts, so the layout run calls __measure() once and the film gets the answer in __FIT.
(() => {
  const root = document.getElementById("root"), DUR = +root.dataset.duration, LOOP = +(root.dataset.loop || 0);
  const mark = (e, k) => e.style.getPropertyValue(k).trim(), all = (k, r = root) => [...r.querySelectorAll("[style]")].filter((e) => mark(e, k));
  // Headlines are cut into words. Words stay whole, so Hebrew and numbers keep their order.
  root.querySelectorAll("[data-h]").forEach((h) => { const walk = (n, hl) => { for (const c of [...n.childNodes]) if (c.nodeType === 3) { const f = document.createDocumentFragment(); c.textContent.split(/(\s+)/).forEach((w) => { if (!w.trim()) return f.append(w ? " " : ""); const s = document.createElement("span"); s.className = hl ? "w hl" : "w"; s.textContent = w; f.append(s); }); c.replaceWith(f); } else walk(c, hl || c.nodeName === "MARK"); }; walk(h, false); });
  const fits = [...root.querySelectorAll("[data-fit]")], chats = [...root.querySelectorAll("[data-chat]")], stacks = [...root.querySelectorAll("[data-stack]")];
  const lone = (e) => { const w = [...e.querySelectorAll(".w")]; if (w.length < 4) return false; const y = w.map((x) => x.offsetTop), last = Math.max(...y); return y.filter((v) => Math.abs(v - last) < 9).length === 1 && w.at(-1).textContent.length < 4; };
  window.__measure = () => {
    const F = { fit: [], chat: [], stack: [] };
    fits.forEach((e) => { const [max, min, h] = e.dataset.fit.split(",").map(Number); let s = max; const ok = () => { e.style.fontSize = s + "px"; return e.scrollHeight <= h + 2 && e.scrollWidth <= e.clientWidth + 1; }; while (s > min && !ok()) s -= 2; for (let k = 0; k < 10 && lone(e) && s > min; k++) { s -= 2; e.style.fontSize = s + "px"; } F.fit.push(s); });
    chats.forEach((c) => F.chat.push([...c.children].map((r) => [r.offsetTop, r.offsetHeight]))); stacks.forEach((c) => F.stack.push([...c.children].map((r) => r.offsetHeight)));
    return F;
  };
  const F = window.__FIT; if (!F) { window.__timelines = {}; return; }
  fits.forEach((e, i) => (e.style.fontSize = F.fit[i] + "px"));

  // The last moment is the first frame again, so the film runs in a circle.
  const open = root.querySelector("[data-open]"); let again = null;
  if (open && LOOP) {
    again = document.createElement("div"); again.className = "sc again"; again.append(...[...root.querySelectorAll("[data-back]")].map((e) => e.cloneNode(true)), open.cloneNode(true));
    again.querySelectorAll("*").forEach((e) => { const g = e.style && mark(e, "--g").split(" "), s = e.style && mark(e, "--s").split(" "); if ((g?.[1] && +g[1] > 0) || (s?.[0] && +s[0] > 0) || +(e.dataset?.at || 0) > 0) e.style.visibility = "hidden"; if (e.style) for (const k of ["--g", "--s", "--z"]) e.style.removeProperty(k); e.removeAttribute("id"); delete e.dataset?.t; });
    again.querySelectorAll("[data-chat]").forEach((c, i) => { c.style.transform = `translateY(${shift(+c.dataset.chat, F.chat[i], last0(c))}px)`; }); again.querySelectorAll("[data-stack]").forEach((c, i) => place(c, F.stack[i], 0));
    root.append(again);
  }
  const tl = gsap.timeline({ paused: true });
  // Any movement, written where the thing is: data-tw='[[at, seconds, from, to, ease]]' (kinetic reels).
  root.querySelectorAll("[data-tw]").forEach((e) => JSON.parse(e.dataset.tw).forEach(([at, d, from, to, ease], i) => tl.fromTo(e, from, { ...to, duration: d, ease: ease || "power2.out", immediateRender: i === 0 && at <= 0.02 }, Math.max(0, at))));
  const M = {
    // A still picture that is never still (voice_story): data-kb says which way the camera goes.
    kb: (e, a, d) => { const [s0, s1, x, y] = e.dataset.kb.split(",").map(Number); tl.fromTo(e, { scale: s0, xPercent: 0, yPercent: 0 }, { scale: s1, xPercent: x, yPercent: y, duration: d, ease: "sine.inOut" }, a); },
    // A spark that flies from its place, again and again; and a light that breathes.
    fly: (e, a, d) => { const [x, y, t] = e.dataset.fly.split(",").map(Number); for (let s = a + +(e.dataset.wait || 0); s + t < a + d; s += t) tl.fromTo(e, { x: 0, y: 0, opacity: 1 }, { x, y, opacity: 0, duration: t * 0.98, ease: "power2.out", immediateRender: false }, s); },
    throb: (e, a, d) => tl.fromTo(e, { opacity: 0.15 }, { opacity: 1, duration: 0.42, ease: "sine.inOut", yoyo: true, repeat: Math.max(1, Math.floor(d / 0.42) - 1) }, a),
    // Parts of a drawn scene (inline SVG, data-m with data-p): a puppet's arm, eyes, mouth.
    swing: (e, a, d) => { const [r, x, y, t, ox, oy] = e.dataset.p.split(",").map(Number); tl.fromTo(e, { rotation: -r / 2, x: -x / 2, y: -y / 2, svgOrigin: `${ox} ${oy}` }, { rotation: r / 2, x: x / 2, y: y / 2, svgOrigin: `${ox} ${oy}`, duration: t, ease: "sine.inOut", yoyo: true, repeat: Math.max(1, Math.floor(d / t) - 1) }, a); },
    talk: (e, a, d) => { const [k, t, ox, oy] = e.dataset.p.split(",").map(Number); tl.fromTo(e, { scaleY: 1, svgOrigin: `${ox} ${oy}` }, { scaleY: k, svgOrigin: `${ox} ${oy}`, duration: t, ease: "sine.inOut", yoyo: true, repeat: Math.max(1, Math.floor(d / t) - 1) }, a); },
    wink: (e, a, d) => { const [every, wait, ox, oy] = e.dataset.p.split(",").map(Number); for (let s = a + 0.5 + wait; s + 0.2 < a + d; s += every) tl.to(e, { scaleY: 0.08, svgOrigin: `${ox} ${oy}`, duration: 0.07 }, s).to(e, { scaleY: 1, svgOrigin: `${ox} ${oy}`, duration: 0.09 }, s + 0.08); },
    yank: (e, a, d) => { const [x, y, r, wait, t, ox, oy] = e.dataset.p.split(",").map(Number); tl.fromTo(e, { x, y, rotation: r, svgOrigin: `${ox} ${oy}` }, { x: 0, y: 0, rotation: 0, svgOrigin: `${ox} ${oy}`, duration: t, ease: "back.out(1.6)" }, a + wait); },
    burst: (e, a, d) => { const [x, y, wait, t] = e.dataset.p.split(",").map(Number); tl.fromTo(e, { x, y, scale: 0.1, opacity: 0, transformOrigin: "50% 50%" }, { x: 0, y: 0, scale: 1, opacity: 1, duration: t, ease: "back.out(1.4)" }, a + wait); },
    drip: (e, a, d) => { const [h, t] = e.dataset.p.split(",").map(Number); for (let s = a; s + t < a + d; s += t) tl.fromTo(e, { y: 0, opacity: 1 }, { y: h, opacity: 0, duration: t * 0.95, ease: "power1.in", immediateRender: false }, s); },
    // The word that is being said right now.
    lit: (e, a, d) => { const own = getComputedStyle(e).textShadow; tl.set(e, { color: "#0B0D12", backgroundColor: "#F6C84C", textShadow: "none" }, a).set(e, { color: "#FFFFFF", backgroundColor: "rgba(246,200,76,0)", textShadow: own }, a + d); },
    pop: (e, a, d) => tl.fromTo(e, { opacity: 0, scale: 0.6, y: 30 }, { opacity: 1, scale: 1, y: 0, duration: d, ease: "back.out(1.8)" }, a),
    up: (e, a, d) => tl.fromTo(e, { opacity: 0, y: 110 }, { opacity: 1, y: 0, duration: d, ease: "expo.out" }, a),
    fade: (e, a, d) => tl.fromTo(e, { opacity: 0 }, { opacity: 1, duration: d }, a),
    out: (e, a, d) => tl.to(e, { opacity: 0, y: -60, scale: 0.96, duration: d, ease: "power2.in" }, a),
    drop: (e, a, d) => tl.fromTo(e, { opacity: 0, y: -170, scale: 0.94 }, { opacity: 1, y: 0, scale: 1, duration: d, ease: "back.out(1.4)" }, a),
    slam: (e, a, d) => tl.fromTo(e.querySelectorAll(".w"), { opacity: 0, scale: 1.7, yPercent: 40, rotation: -4 }, { opacity: 1, scale: 1, yPercent: 0, rotation: 0, duration: d, ease: "back.out(1.4)", stagger: 0.07 }, a),
    rise: (e, a, d) => tl.fromTo(e.querySelectorAll(".w"), { opacity: 0, yPercent: 90, rotationX: -50 }, { opacity: 1, yPercent: 0, rotationX: 0, duration: d + 0.1, ease: "expo.out", stagger: 0.055 }, a),
    whip: (e, a, d) => tl.fromTo(e, { xPercent: -106, skewX: 10, filter: "blur(16px)" }, { xPercent: 0, skewX: 0, filter: "blur(0px)", duration: d, ease: "expo.out" }, a),
    zoomin: (e, a, d) => tl.fromTo(e, { opacity: 0, scale: 1.35, filter: "blur(12px)" }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: d, ease: "power4.out" }, a),
    card: (e, a, d) => tl.fromTo(e, { opacity: 0, transformPerspective: 1200, rotationX: 38, y: 130, scale: 0.9 }, { opacity: 1, rotationX: 0, y: 0, scale: 1, duration: d, ease: "back.out(1.4)" }, a),
    toss: (e, a, d) => tl.fromTo(e, { opacity: 0, transformPerspective: 1200, y: 420, rotation: 14, rotationY: 40, scale: 0.8 }, { opacity: 1, y: 0, rotation: 0, rotationY: 0, scale: 1, duration: d, ease: "back.out(1.4)" }, a),
    shake: (e, a, d) => tl.to(e, { keyframes: { x: [0, -20, 16, -11, 6, 0], rotation: [0, -0.8, 0.7, -0.4, 0.2, 0] }, duration: d }, a),
    punch: (e, a, d) => tl.to(e, { scale: 1.13, duration: d, ease: "back.out(1.4)" }, a),
    drift: (e, a, d) => tl.fromTo(e, { scale: 1 }, { scale: 1.035, transformOrigin: "50% 24%", duration: d, ease: "none" }, a),
    grow: (e, a, d) => tl.fromTo(e, { scaleY: 0 }, { scaleY: 1, duration: d, ease: "expo.out", transformOrigin: "50% 100%" }, a),
    wide: (e, a, d) => tl.fromTo(e, { scaleX: 0 }, { scaleX: 1, duration: d, ease: "expo.out", transformOrigin: "100% 50%" }, a),
    fill: (e, a, d) => tl.fromTo(e, { scaleX: 0 }, { scaleX: 1, duration: d, ease: "none", transformOrigin: "100% 50%" }, a),
    drain: (e, a, d) => tl.fromTo(e, { scaleX: 1 }, { scaleX: 0, duration: d, ease: "none", transformOrigin: "100% 50%" }, a),
    swipe: (e, a, d) => a < 0.6 || tl.fromTo(e.querySelectorAll("mark"), { backgroundSize: "0% 100%" }, { backgroundSize: "100% 100%", duration: d, ease: "power3.inOut", stagger: 0.12 }, a),
    pulse: (e, a, d) => tl.to(e, { scale: 1.04, duration: 0.45, ease: "sine.inOut", yoyo: true, repeat: Math.max(1, Math.floor(d / 0.45)) }, a),
    ring: (e, a, d) => tl.fromTo(e, { opacity: 0, scale: 1.25 }, { opacity: 1, scale: 1, duration: 0.35, ease: "back.out(1.4)" }, a).to(e, { boxShadow: "0 0 0 16px #ffffff00", duration: Math.max(0.3, d - 0.35), ease: "power2.out" }, a + 0.35),
    type: (e, a, d) => { const s = e.textContent, n = { v: 0, get value() { return this.v; }, set value(x) { this.v = x; e.textContent = s.slice(0, Math.round(x)); } }; e.textContent = ""; tl.to(n, { value: s.length, duration: d, ease: "none" }, a); },
    blink: (e, a, d) => { for (let t = a; t < a + d; t += 0.8) tl.set(e, { opacity: 0 }, t + 0.45).set(e, { opacity: 1 }, t + 0.8); },
    dots: (e, a, d) => [...e.children].forEach((c, i) => tl.to(c, { y: -9, opacity: 1, duration: 0.18, yoyo: true, repeat: Math.max(1, Math.ceil(d / 0.18) | 1), ease: "sine.inOut" }, a + i * 0.09)),
    sway: (e, a, d) => tl.to(e, { keyframes: { x: [0, 130, -70, 0], y: [0, -90, 110, 0], scale: [1, 1.12, 0.95, 1] }, duration: d, ease: "sine.inOut" }, a),
    flow: (e, a, d) => tl.fromTo(e, { backgroundPosition: "0px 0px" }, { backgroundPosition: "56px 112px", duration: d, ease: "none" }, a),
    film: (e, a, d) => { for (let i = 0, t = a; t < a + d; t += 1 / 6, i++) tl.set(e, { x: -((i * 137) % 256), y: -((i * 89) % 256) }, t); },
  };
  function last0(c) { return [...c.children].reduce((n, r, i) => (+r.dataset.at <= 0 ? i : n), 0); }
  function shift(h, rows, i, typing) { const [y, k] = rows[i]; return h - (y + (typing ? Math.min(k, 92) : k)); }
  function place(c, hs, t) { const kids = [...c.children]; kids.forEach((r, i) => { let y = 0; kids.forEach((o, j) => { if (j > i && +o.dataset.at <= t) y += hs[j] + 18; }); r.style.transform = `translateY(${y}px)`; }); }
  all("--s").forEach((e) => { const [a, b] = mark(e, "--s").split(" ").map(Number); e.style.visibility = a > 0 ? "hidden" : "visible"; if (a > 0) tl.set(e, { visibility: "visible" }, a); if (b) tl.set(e, { visibility: "hidden" }, b); });
  all("--g").forEach((e) => { for (const g of mark(e, "--g").split("/")) { const [n, a, d] = g.trim().split(" "); if (+a > 0 || ["drift", "sway", "flow", "film", "blink", "dots", "swipe", "kb", "lit", "fly", "throb", "swing", "talk", "wink", "yank", "burst", "drip"].includes(n)) M[n](e, Math.max(0, +a), +d); } });
  all("--z").forEach((e) => { const m = JSON.parse(mark(e, "--z")), v = (k) => ({ scale: k[1], x: k[2], y: k[3], rotationX: k[4], rotationY: k[5] }); m.slice(1).forEach((k, i) => tl.fromTo(e, v(m[i]), { ...v(k), duration: k[0] - m[i][0], ease: i ? "power3.inOut" : "expo.out", immediateRender: i === 0 }, m[i][0])); });
  // A chat keeps its last line at the bottom; a new line first shows three dots, then its text.
  chats.forEach((c, n) => { const h = +c.dataset.chat, rows = F.chat[n], kids = [...c.children]; tl.set(c, { y: shift(h, rows, last0(c)) }, 0); kids.forEach((r, i) => { const at = +r.dataset.at, ty = +(r.dataset.typing || 0), b = r.querySelector(".b"), dots = r.querySelector(".dots"); if (at <= 0) { if (dots) dots.style.display = "none"; return; }
    if (ty && dots) { b.style.opacity = 0; dots.style.opacity = 0; tl.to(c, { y: shift(h, rows, i, true), duration: 0.22, ease: "power3.out" }, at - ty).to(dots, { opacity: 1, duration: 0.1 }, at - ty).set(dots, { opacity: 0 }, at); M.dots(dots, at - ty, ty); } else if (dots) dots.style.display = "none";
    tl.to(c, { y: shift(h, rows, i), duration: 0.26, ease: "power3.out" }, at).fromTo(b, { opacity: 0, scale: 0.72, transformOrigin: r.dataset.me ? "0% 100%" : "100% 0%" }, { opacity: 1, scale: 1, duration: 0.3, ease: "back.out(1.6)" }, at); }); });
  // Notifications: the newest lands on top and pushes the others down.
  stacks.forEach((c, n) => { const hs = F.stack[n], kids = [...c.children]; place(c, hs, 0); const y = kids.map((r) => +(/translateY\((.+?)px/.exec(r.style.transform)?.[1] || 0)); kids.forEach((r, i) => { r.style.transform = ""; tl.set(r, { y: y[i] }, 0); }); kids.forEach((r, i) => { const at = +r.dataset.at; if (at <= 0) return; tl.fromTo(r, { opacity: 0, scale: 0.86, y: -90 }, { opacity: 1, scale: 1, y: 0, duration: 0.36, ease: "back.out(1.4)" }, at); y[i] = 0; for (let j = 0; j < i; j++) { y[j] += hs[i] + 18; tl.to(kids[j], { y: y[j], duration: 0.32, ease: "power3.out" }, at); } }); });
  root.querySelectorAll("[data-count]").forEach((e) => { if (e.closest(".again")) return; const [a, b, s, f, d] = e.dataset.count.split(",").map(Number); e.textContent = a.toFixed(d); const n = { v: a, get value() { return this.v; }, set value(x) { this.v = x; e.textContent = x.toFixed(d); } }; tl.to(n, { value: b, duration: f - s, ease: "power3.out" }, s); });
  if (again) { again.style.visibility = "hidden"; tl.set(again, { visibility: "visible" }, DUR - LOOP).fromTo(again, { yPercent: 104 }, { yPercent: 0, duration: LOOP - 0.04, ease: "power4.out" }, DUR - LOOP); }
  tl.to({}, { duration: 0.001 }, DUR - 0.001);
  window.__timelines = window.__timelines || {}; window.__timelines.main = tl;
})();
