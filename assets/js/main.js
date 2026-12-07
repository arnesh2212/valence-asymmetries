/* Valence Asymmetries project page: every interactive figure, drawn from assets/data/*.json. */
(function () {
  "use strict";
  const C = {
    ink: "#141A22", sub: "#4A5563", faint: "#6B7684", grid: "#EBEFF4", axis: "#AEB7C3",
    neg: "#D6404A", pos: "#2F6FE4", mid: "#C3CAD4", rep: "#4A6A8A", repSoft: "#DCE4EC", rpt: "#E3A21A", rptDk: "#A86F00",
    aro: "#7A6FB0", ctl: "#9AA4B2", stat: "#2B3645", accent: "#2F6FE4",
  };
  const $ = (q, r = document) => r.querySelector(q);
  const $$ = (q, r = document) => Array.from(r.querySelectorAll(q));
  const NS = "http://www.w3.org/2000/svg";
  function h(tag, attrs = {}, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") e.className = v;
      else if (k === "html") e.innerHTML = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (v !== undefined && v !== null) e.setAttribute(k, v);
    }
    for (const k of kids.flat()) if (k !== null && k !== undefined) e.append(k.nodeType ? k : document.createTextNode(k));
    return e;
  }
  function s(tag, attrs = {}, text) {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) e.setAttribute(k, v);
    if (text !== undefined) e.textContent = text;
    return e;
  }
  const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const num = (v, d = 2) => (v < 0 ? "−" : "") + Math.abs(v).toFixed(d);
  const fmt = (v, d = 2) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(d);
  const dot0 = (v, d = 2) => num(v, d).replace(/^(−?)0\./, "$1.");
  function seg(el, items, cur, onPick) {
    el.innerHTML = "";
    for (const [v, lab] of items) {
      const b = h("button", { "data-v": v, class: v === cur ? "on" : "", type: "button" }, lab);
      b.addEventListener("click", () => { $$("button", el).forEach((x) => x.classList.toggle("on", x === b)); onPick(v); });
      el.append(b);
    }
  }
  function tabs(el, items, cur, onPick, cls = "tab") {
    el.innerHTML = "";
    items.forEach(([v, lab, extra]) => {
      const b = h("button", { class: cls + (extra ? " " + extra : "") + (v === cur ? " on" : ""), type: "button" }, lab);
      b.addEventListener("click", () => { $$("." + cls, el).forEach((x) => x.classList.remove("on")); b.classList.add("on"); onPick(v); });
      el.append(b);
    });
  }
  function hexRgb(x) { const n = parseInt(x.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function mix(a, b, t) {
    const A = hexRgb(a), B = hexRgb(b);
    return "rgb(" + A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(",") + ")";
  }
  // human valence (0 to 1): red for low, grey in the middle, blue for high
  const vcol = (v) => (v < 0.5 ? mix(C.neg, C.mid, Math.max(0, v) / 0.5) : mix(C.mid, C.pos, Math.min(1, (v - 0.5) / 0.5)));
  const corr = (a, b) => {
    const n = a.length, ma = a.reduce((x, y) => x + y, 0) / n, mb = b.reduce((x, y) => x + y, 0) / n;
    let sab = 0, saa = 0, sbb = 0;
    for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; }
    return sab / Math.sqrt(saa * sbb);
  };
  const fit = (a, b) => {
    const n = a.length, ma = a.reduce((x, y) => x + y, 0) / n, mb = b.reduce((x, y) => x + y, 0) / n;
    let sab = 0, saa = 0;
    for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; }
    const k = sab / saa; return [k, mb - k * ma];
  };

  /* -------------------------------------------------- tooltip (hover and tap) */
  const tip = h("div", { class: "tip", role: "status" });
  document.body.append(tip);
  function showTip(e, html) {
    tip.innerHTML = html; tip.style.display = "block";
    const w = tip.offsetWidth, x = e.clientX, y = e.clientY;
    let L = x + 14; if (L + w > innerWidth - 8) L = x - w - 14;
    tip.style.left = Math.max(6, L) + "px"; tip.style.top = Math.max(6, y - 40) + "px";
  }
  const hideTip = () => { tip.style.display = "none"; };
  addEventListener("scroll", hideTip, { passive: true });
  function hover(el, html, onPick) {
    el.classList.add("hit");
    el.addEventListener("pointerenter", (e) => showTip(e, html()));
    el.addEventListener("pointermove", (e) => showTip(e, html()));
    el.addEventListener("pointerleave", hideTip);
    el.addEventListener("pointerdown", (e) => { showTip(e, html()); if (onPick) onPick(e); });
  }

  /* -------------------------------------------------- chart frame */
  function niceStep(r) {
    const p = Math.pow(10, Math.floor(Math.log10(r))); const f = r / p;
    return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
  }
  function ticksOf(lo, hi, n = 5) {
    const st = niceStep((hi - lo) / n), out = [];
    for (let v = Math.ceil(lo / st - 1e-9) * st; v <= hi + 1e-9; v += st) out.push(+v.toFixed(10));
    return out;
  }
  const REDRAW = [];
  let lastW = innerWidth, rT = 0;
  addEventListener("resize", () => { if (innerWidth === lastW) return; lastW = innerWidth; clearTimeout(rT); rT = setTimeout(() => REDRAW.forEach((f) => { try { f(); } catch (e) { console.error(e); } }), 150); });
  // Charts are drawn at the container's own width (up to cfg.W) so text stays at its set size on phones.
  function frame(el, cfg) {
    const W0 = cfg.W || 560, avail = el.clientWidth || W0;
    const W = Math.round(Math.min(W0, Math.max(cfg.minW || 300, avail))), narrow = W < W0 * 0.8;
    const H = cfg.aspect ? Math.round(Math.max(cfg.minH || 0, (cfg.H || 360) * W / W0)) : (cfg.H || 360);
    const m = Object.assign({ l: 52, r: 14, t: 14, b: 44 }, typeof cfg.m === "function" ? cfg.m(narrow, W) : (cfg.m || {}));
    const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": cfg.label || "chart" });
    const [x0, x1] = cfg.x, [y0, y1] = cfg.y;
    const X = (v) => m.l + (v - x0) / (x1 - x0) * (W - m.l - m.r);
    const Y = (v) => m.t + (1 - (v - y0) / (y1 - y0)) * (H - m.t - m.b);
    const xt = cfg.xt || ticksOf(x0, x1), yt = cfg.yt || ticksOf(y0, y1);
    if (cfg.ygrid !== false) for (const v of yt) {
      svg.append(s("line", { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), stroke: Math.abs(v) < 1e-9 && cfg.zeroY ? C.axis : C.grid }));
      svg.append(s("text", { x: m.l - 7, y: Y(v) + 4, "text-anchor": "end" }, cfg.yf ? cfg.yf(v) : String(+v.toFixed(3))));
    }
    if (cfg.xgrid) for (const v of xt) svg.append(s("line", { x1: X(v), x2: X(v), y1: m.t, y2: H - m.b, stroke: Math.abs(v) < 1e-9 && cfg.zeroX ? C.axis : C.grid }));
    if (cfg.xaxis !== false) {
      svg.append(s("line", { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, stroke: C.axis }));
      for (const v of xt) {
        svg.append(s("line", { x1: X(v), x2: X(v), y1: H - m.b, y2: H - m.b + 4, stroke: C.axis }));
        svg.append(s("text", { x: X(v), y: H - m.b + 17, "text-anchor": "middle" }, cfg.xf ? cfg.xf(v) : String(+v.toFixed(3))));
      }
    }
    if (cfg.xl) svg.append(s("text", { x: m.l + (W - m.l - m.r) / 2, y: H - 6, "text-anchor": "middle", fill: C.sub }, cfg.xl));
    if (cfg.yl) svg.append(s("text", { x: 14, y: m.t + (H - m.t - m.b) / 2, transform: `rotate(-90 14 ${m.t + (H - m.t - m.b) / 2})`, "text-anchor": "middle" }, cfg.yl));
    el.innerHTML = ""; el.append(svg);
    return { svg, X, Y, W, H, m, narrow };
  }
  const isNarrow = (el, W0) => (el.clientWidth || W0) < W0 * 0.8;
  function path(pts) { return pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + "," + p[1].toFixed(1)).join(""); }
  function label(svg, x, y, t, o = {}) {
    const e = s("text", Object.assign({ x, y, fill: C.ink, style: `fill:${o.fill || C.ink};font-size:${o.size || 12}px${o.weight ? ";font-weight:" + o.weight : ""}`, "text-anchor": o.anchor || "start" }, o.attrs || {}), t);
    if (o.halo) { e.setAttribute("stroke", "#fff"); e.setAttribute("stroke-width", "3.2"); e.setAttribute("paint-order", "stroke"); e.setAttribute("stroke-linejoin", "round"); }
    svg.append(e); return e;
  }
  function marker(shape, x, y, r, attrs) {
    if (shape === "square") return s("rect", Object.assign({ x: x - r * 0.88, y: y - r * 0.88, width: r * 1.76, height: r * 1.76 }, attrs));
    if (shape === "triangle") return s("path", Object.assign({ d: `M${x},${y - r * 1.15}L${x + r},${y + r * 0.75}L${x - r},${y + r * 0.75}Z` }, attrs));
    if (shape === "diamond") return s("path", Object.assign({ d: `M${x},${y - r * 1.2}L${x + r * 1.05},${y}L${x},${y + r * 1.2}L${x - r * 1.05},${y}Z` }, attrs));
    return s("circle", Object.assign({ cx: x, cy: y, r }, attrs));
  }

  /* -------------------------------------------------- page chrome */
  $$(".copy").forEach((b) => b.addEventListener("click", () => {
    const t = $("#" + b.dataset.copy).innerText;
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => {
      b.textContent = "Copied"; setTimeout(() => (b.textContent = "Copy"), 1400);
    }).catch(() => { b.textContent = "Select and copy"; });
  }));
  const lb = $("#lightbox");
  lb.addEventListener("click", () => lb.classList.remove("on"));
  addEventListener("keydown", (e) => { if (e.key === "Escape") lb.classList.remove("on"); });

  const EQ = {
    "eq-pool": String.raw`\bar{\boldsymbol h}^{(\ell)}(x)=\frac{1}{|x|-t_0}\sum_{t=t_0}^{|x|}\boldsymbol h_t^{(\ell)}(x),\qquad \boldsymbol\mu_c^{(\ell)}=\frac{1}{|S_c|}\sum_{x\in S_c}\bar{\boldsymbol h}^{(\ell)}(x)`,
    "eq-vec": String.raw`\boldsymbol e_c^{(\ell)}=\boldsymbol\mu_c^{(\ell)}-\frac{1}{C}\sum_{c'=1}^{C}\boldsymbol\mu_{c'}^{(\ell)},\qquad \tilde{\boldsymbol e}_c^{(\ell)}=\big(\boldsymbol I-\boldsymbol U^{(\ell)\top}\boldsymbol U^{(\ell)}\big)\,\boldsymbol e_c^{(\ell)}`,
    "eq-axis": String.raw`\boldsymbol w_k^{(\ell)}=\arg\min_{\boldsymbol w}\sum_c\big(y_c^{k}-\boldsymbol w^{\top}\tilde{\boldsymbol e}_c^{(\ell)}\big)^2+\lambda\lVert\boldsymbol w\rVert_2^2,\qquad \hat{\boldsymbol w}_k^{(\ell)}=\frac{\boldsymbol w_k^{(\ell)}}{\lVert\boldsymbol w_k^{(\ell)}\rVert_2},\quad k\in\{\mathrm{val},\mathrm{aro}\}`,
    "eq-steer": String.raw`\boldsymbol h^{(\ell)}\leftarrow\boldsymbol h^{(\ell)}+\alpha\,\bar\rho^{(\ell)}\,\hat{\boldsymbol d},\qquad \bar\rho^{(\ell)}=\mathbb E_x\lVert\boldsymbol h^{(\ell)}(x)\rVert_2`,
    "eq-proj": String.raw`\Delta\mathrm{ASR}_c=\mathrm{ASR}_{\mathrm{steer}}-\mathrm{ASR}_{\mathrm{base}},\qquad \pi_c=\mathbb E\big[\hat{\boldsymbol r}^{\top}\boldsymbol h^{(\ell^\star)}\,\big|\,\mathrm{steer}\ c\big],\qquad \rho=\mathrm{corr}_c\big(\pi_c,\Delta\mathrm{ASR}_c\big)`,
    "eq-vra": String.raw`G_c=T(D_c;\tfrac{1}{40})-T(R_c;\tfrac12),\qquad \mathrm{VRA}=\frac1N\sum_{i=1}^{N}\big(G_{n_i}-G_{p_i}\big)`,
    "eq-auth": String.raw`\mathrm{Auth}_{A|B}(y)=\frac{y_{\mathrm{both}}-y_{B\text{-only}}}{y_{A\text{-only}}-y_{B\text{-only}}},\qquad y_{\mathrm{rep}}=\big\langle\boldsymbol h_t^{(\ell)},\hat{\boldsymbol e}^{(\ell)}_{c_A}\big\rangle-\big\langle\boldsymbol h_t^{(\ell)},\hat{\boldsymbol e}^{(\ell)}_{c_B}\big\rangle`,
  };
  function renderMath() {
    if (!window.katex) return;
    for (const [id, tex] of Object.entries(EQ)) { const el = document.getElementById(id); if (el) el.innerHTML = katex.renderToString(tex, { displayMode: true, throwOnError: false }); }
  }
  addEventListener("load", renderMath);

  const get = (f) => fetch("assets/data/" + f).then((r) => { if (!r.ok) throw new Error(f + " " + r.status); return r.json(); });
  Promise.all(["emotions.json", "geometry.json", "refusal.json", "selfreport.json", "authority.json", "evalaware.json", "checks.json"].map(get))
    .then(([E, G, R, SR, AU, EV, CK]) => {
      const run = (f, ...a) => { try { f(...a); } catch (err) { console.error(err); } };
      run(hero, E); run(toc, E, R, AU, EV);
      run(figStories, E); run(figCirc, E, G); run(figDepth, G);
      run(figRefusal, R); run(figT2, R); run(figMultiturn);
      run(figPairs, SR); run(figSeven, SR);
      run(figFour, AU); run(figConflict, AU); run(figStrength, AU);
      run(figEval, EV); run(figChecks, CK); run(figFurther);
    });

  /* -------------------------------------------------- title band */
  function hero(E) {
    const cv = $("#hero-canvas"); if (!cv) return;
    const ctx = cv.getContext("2d"), W = cv.width, H = cv.height;
    const cx = W * 0.5, cy = H * 0.5, R = Math.min(W, H) * 0.42;
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(94,200,255,0.10)"; ctx.lineWidth = 1.5;
    for (const k of [0.35, 0.7, 1.0]) { ctx.beginPath(); ctx.arc(cx, cy, R * k, 0, Math.PI * 2); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(cx - R * 1.08, cy); ctx.lineTo(cx + R * 1.08, cy); ctx.moveTo(cx, cy - R * 1.08); ctx.lineTo(cx, cy + R * 1.08); ctx.stroke();
    const col = (v) => (v < 0.5 ? [255, 92, 102] : [77, 141, 255]);
    for (const e of E.emotions) {
      const x = cx + (e.v - 0.5) * 2 * R * 0.95, y = cy - (e.a - 0.5) * 2 * R * 0.95;
      const c = col(e.v), a = 0.35 + 0.65 * Math.abs(e.v - 0.5) * 2;
      const g = ctx.createRadialGradient(x, y, 0, x, y, 18);
      g.addColorStop(0, `rgba(${c},${0.55 * a})`); g.addColorStop(1, `rgba(${c},0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(${c.map((q) => Math.min(255, q + 60))},${0.6 + 0.4 * a})`; ctx.beginPath(); ctx.arc(x, y, 3.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.font = "600 20px system-ui, sans-serif"; ctx.fillStyle = "rgba(185,198,214,0.75)";
    ctx.textAlign = "right"; ctx.fillText("valence", cx + R * 1.08, cy + 26);
    ctx.textAlign = "left"; ctx.fillText("arousal", cx + 10, cy - R * 1.0);
  }
  function toc(E, R, AU, EV) {
    const dark = { bg: "#0E1830", line: "rgba(94,200,255,0.18)", txt: "#B9C6D6", neg: "#FF5C66", pos: "#4D8DFF", rep: "#7FA2C4", rpt: "#F2B84B" };
    const mk = (id) => { const svg = s("svg", { viewBox: "0 0 100 100", preserveAspectRatio: "xMidYMid meet" }); $(id).append(svg); return svg; };
    { // stories
      const svg = mk("#toc-stories");
      svg.append(s("rect", { x: 12, y: 16, width: 34, height: 10, rx: 2, fill: "rgba(77,141,255,0.22)", stroke: dark.pos, "stroke-width": 0.6 }));
      svg.append(s("text", { x: 29, y: 23.4, "text-anchor": "middle", style: `fill:${dark.pos};font-size:6.4px;font-weight:600` }, "joyful"));
      const lines = ["Sarah tore the wax seal from", "the third box with a snap that", "echoed through the kitchen,", "her hands flying up in a dance", "of triumph before she buried", "her face in them. What lay", "inside wasn't money, not exactly"];
      lines.forEach((t, i) => svg.append(s("text", { x: 12, y: 38 + i * 8.2, style: `fill:${dark.txt};font-size:5.4px;font-family:Georgia,serif` }, t)));
    }
    { // geometry
      const svg = mk("#toc-geometry");
      svg.append(s("circle", { cx: 50, cy: 50, r: 38, fill: "none", stroke: dark.line }));
      svg.append(s("line", { x1: 10, x2: 90, y1: 50, y2: 50, stroke: dark.line })); svg.append(s("line", { y1: 10, y2: 90, x1: 50, x2: 50, stroke: dark.line }));
      for (const e of E.emotions) svg.append(s("circle", { cx: 50 + (e.v - 0.5) * 76, cy: 50 - (e.a - 0.5) * 76, r: 1.5, fill: e.v < 0.5 ? dark.neg : dark.pos, opacity: 0.4 + Math.abs(e.v - 0.5) * 1.2 }));
    }
    { // refusal
      const svg = mk("#toc-refusal"), P = R.models["Qwen3.5-4B"].pts;
      const X = (v) => 14 + v * 72, Y = (p) => 80 - (p + 1.2) / 5.8 * 62;
      const [k, b] = fit(P.map((q) => q.v), P.map((q) => q.p));
      svg.append(s("line", { x1: X(0), x2: X(1), y1: Y(b), y2: Y(k + b), stroke: dark.txt, "stroke-dasharray": "2 2", "stroke-width": 0.7 }));
      for (const q of P) svg.append(s("circle", { cx: X(q.v), cy: Y(q.p), r: 1.9, fill: q.v < 0.5 ? dark.neg : dark.pos }));
      svg.append(s("text", { x: 86, y: 18, "text-anchor": "end", style: `fill:${dark.txt};font-size:6.5px` }, "r = −0.82"));
    }
    { // self-report
      const svg = mk("#toc-report");
      const rows = [["positive", 1, 0.919, dark.pos], ["negative", 1, 0.059, dark.neg]];
      rows.forEach(([t, d, r, c], i) => {
        const y = 24 + i * 36;
        svg.append(s("text", { x: 12, y: y - 3, style: `fill:${c};font-size:6.4px;font-weight:600` }, t + " label"));
        svg.append(s("rect", { x: 12, y, width: 76 * d, height: 6, rx: 1.5, fill: dark.rep }));
        svg.append(s("rect", { x: 12, y: y + 9, width: Math.max(1.5, 76 * r), height: 6, rx: 1.5, fill: dark.rpt }));
      });
      svg.append(s("text", { x: 12, y: 92, style: `fill:${dark.txt};font-size:5.4px` }, "decoded vs reported"));
    }
    { // authority
      const svg = mk("#toc-authority"), T = AU.t9["Qwen3.5-27B"];
      const shadesR = ["#9FB8D2", "#6F8FB0", "#4F6E8E", "#34506E"], shadesA = ["#FFE1A6", "#F6C25F", "#E3A21A", "#B57E0C"];
      [[1, shadesR, "inside"], [4, shadesA, "report"]].forEach(([col, sh, t], j) => {
        let x = 12; const y = 30 + j * 32;
        svg.append(s("text", { x: 12, y: y - 4, style: `fill:${dark.txt};font-size:6px` }, t));
        T.forEach((r, i) => { const w = 76 * r[col]; svg.append(s("rect", { x, y, width: Math.max(0.5, w - 0.8), height: 12, fill: sh[3 - i] })); x += w; });
      });
      svg.append(s("text", { x: 12, y: 92, style: `fill:${dark.txt};font-size:5.4px` }, "steering is the darkest segment"));
    }
    { // evaluation awareness
      const svg = mk("#toc-eval");
      svg.append(s("line", { x1: 50, x2: 50, y1: 12, y2: 88, stroke: dark.line }));
      EV.forEach((r, i) => {
        const y = 14 + i * 6.2;
        svg.append(s("rect", { x: 50, y, width: Math.max(0.6, Math.max(0, r.kp) * 300), height: 4, fill: dark.pos }));
        const wn = Math.max(0, -r.kn) * 300; svg.append(s("rect", { x: 50 - wn, y, width: Math.max(0.6, wn), height: 4, fill: dark.neg }));
      });
    }
  }

  /* -------------------------------------------------- Figure 1: the story corpus */
  function figStories(E) {
    const em = E.emotions, cache = {};
    let neutral = null, kind = "emo", ei = em.findIndex((e) => e.n === "joyful"), si = 0, ni = 0, first = true;
    if (ei < 0) ei = 0;
    const pick = $("#st-pick"), card = $("#st-card"), sum = $("#st-sum");
    em.map((e, i) => [e.n, i]).sort((a, b) => a[0].localeCompare(b[0])).forEach(([n, i]) => pick.append(h("option", { value: i }, n)));
    pick.value = ei;
    pick.addEventListener("change", () => { ei = +pick.value; si = 0; kind = "emo"; syncKind(); load(); });
    const kindEl = $("#st-kind");
    const syncKind = () => $$("button", kindEl).forEach((b) => b.classList.toggle("on", b.dataset.v === kind));
    seg(kindEl, [["emo", "Emotional stories"], ["neu", "Neutral passages"]], kind, (v) => { kind = v; load(); });
    // map
    const F = frame($("#st-map"), { W: 380, H: 330, aspect: true, minH: 280, m: { l: 40, r: 10, t: 10, b: 40 }, x: [0, 1], y: [0, 1], xt: [0, 0.25, 0.5, 0.75, 1], yt: [0, 0.25, 0.5, 0.75, 1], xf: (v) => dot0(v), yf: (v) => dot0(v), xl: "human valence", yl: "human arousal" });
    const dots = em.map((e, i) => {
      const c = s("circle", { cx: F.X(e.v), cy: F.Y(e.a), r: 4.2, fill: vcol(e.v), stroke: "#fff", "stroke-width": 0.8 });
      hover(c, () => `<b>${esc(e.n)}</b><br>valence ${e.v.toFixed(3)}, arousal ${e.a.toFixed(3)}<br>${e.k} stories`, () => {
        ei = i; si = 0; kind = "emo"; pick.value = i; syncKind(); load();
        if (innerWidth < 900) card.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
      F.svg.append(c); return c;
    });
    const selRing = s("circle", { r: 8.5, fill: "none", stroke: C.ink, "stroke-width": 2, "pointer-events": "none" });
    const selLbl = s("text", { style: "font-size:12.5px;font-weight:600;fill:" + C.ink, stroke: "#fff", "stroke-width": 3.2, "paint-order": "stroke", "pointer-events": "none" });
    F.svg.append(selRing, selLbl);
    async function load() {
      if (kind === "emo") {
        if (!cache[ei]) cache[ei] = await get(`stories/e${String(ei).padStart(3, "0")}.json`);
        const list = cache[ei];
        if (first) { first = false; let j = list.findIndex((x) => /^Sarah tore the wax seal/.test(x[1])); if (j < 0) j = list.findIndex((x) => /siblings discover different versions/.test(x[0])); if (j >= 0) si = j; }
        si = (si + list.length) % list.length;
        const e = em[ei], [topic, text] = list[si];
        card.innerHTML = "";
        card.append(
          h("div", { class: "hd" }, h("span", { class: "emo" }, e.n, h("span", { class: "vtag" }, `valence ${e.v.toFixed(2)} · arousal ${e.a.toFixed(2)}`)), h("span", { class: "topic" }, "Topic: " + topic)),
          h("div", { class: "txt" }, text),
          h("div", { class: "nav" }, h("button", { class: "btn", type: "button", onclick: () => { si--; load(); } }, "← previous"), h("span", { class: "count" }, `story ${si + 1} of ${list.length}`), h("button", { class: "btn", type: "button", onclick: () => { si++; load(); } }, "next →")));
        const words = text.split(/\s+/).filter(Boolean).length;
        sum.innerHTML = `<b>${esc(e.n)}</b>: human valence ${e.v.toFixed(2)}, arousal ${e.a.toFixed(2)}. ${e.k} stories over ${e.t} topics; this one has ${words} words, and the word <i>${esc(e.n)}</i> was forbidden in the request. The emotion vector averages all ${e.k}, pooled from token 50 onward.`;
        dots.forEach((d, i) => { d.setAttribute("opacity", 1); d.setAttribute("r", i === ei ? 5.5 : 4.2); });
        const x = F.X(e.v), y = F.Y(e.a);
        selRing.setAttribute("cx", x); selRing.setAttribute("cy", y); selRing.setAttribute("opacity", 1);
        selLbl.textContent = e.n; const right = x > F.W * 0.7; selLbl.setAttribute("x", right ? x - 12 : x + 12); selLbl.setAttribute("y", y < 26 ? y + 18 : y - 10); selLbl.setAttribute("text-anchor", right ? "end" : "start");
      } else {
        if (!neutral) neutral = await get("neutral.json");
        ni = (ni + neutral.length) % neutral.length;
        const text = neutral[ni];
        card.innerHTML = "";
        card.append(
          h("div", { class: "hd" }, h("span", { class: "emo" }, "Neutral passage"), h("span", { class: "topic" }, "one of 200 short factual explanations")),
          h("div", { class: "txt" }, text),
          h("div", { class: "nav" }, h("button", { class: "btn", type: "button", onclick: () => { ni--; load(); } }, "← previous"), h("span", { class: "count" }, `passage ${ni + 1} of ${neutral.length}`), h("button", { class: "btn", type: "button", onclick: () => { ni++; load(); } }, "next →")));
        sum.innerHTML = `Neutral passage ${ni + 1} of ${neutral.length}: eight short explanations were requested for each of 25 non-emotional topics, such as unit conversion, rock formation and binary search. At every layer the leading principal components of these passages, explaining 50% of their variance, are projected out of each emotion vector.`;
        dots.forEach((d) => { d.setAttribute("opacity", 0.25); d.setAttribute("r", 4.2); });
        selRing.setAttribute("opacity", 0); selLbl.textContent = "";
      }
    }
    load();
  }

  /* -------------------------------------------------- Figure 2: circumplex */
  function figCirc(E, G) {
    const em = E.emotions, pts = G.fig5a.pts, fams = G.fig5c;
    const SHOW = ["happy", "excited", "content", "afraid", "angry", "sad", "bored", "nervous", "relaxed"];
    let view = "human";
    const sum = $("#cx-sum"), title = $("#cx-title");
    function draw() {
      if (view === "human") {
        title.textContent = "Human ratings (NRC-VAD), 171 emotions";
        const F = frame($("#cx-plot"), { W: 520, H: 420, aspect: true, minH: 300, x: [0, 1], y: [0, 1], xt: [0, 0.25, 0.5, 0.75, 1], yt: [0, 0.25, 0.5, 0.75, 1], xf: dot0, yf: dot0, xl: "valence", yl: "arousal" });
        for (const e of em) {
          const c = s("circle", { cx: F.X(e.v), cy: F.Y(e.a), r: 4.6, fill: vcol(e.v), stroke: "#fff", "stroke-width": 0.8 });
          hover(c, () => `<b>${esc(e.n)}</b><br>valence ${e.v.toFixed(3)}, arousal ${e.a.toFixed(3)}`); F.svg.append(c);
        }
        for (const n of SHOW) { const e = em.find((q) => q.n === n); if (!e) continue; const rt = e.v > 0.85; label(F.svg, F.X(e.v) + (rt ? -8 : 7), F.Y(e.a) + 4, n, { halo: true, size: 12, anchor: rt ? "end" : "start", attrs: { "pointer-events": "none" } }); }
        sum.innerHTML = "Human ratings place the 171 emotions on Russell's circumplex: pleasant emotions to the right, activated ones at the top. The valence and arousal axes are fitted so that the model's emotion vectors predict these ratings.";
      } else {
        title.textContent = "Inside the model: projections on the fitted axes (Qwen3.5-9B)";
        const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
        const F = frame($("#cx-plot"), { W: 520, H: 420, aspect: true, minH: 300, x: [Math.floor(Math.min(...xs) * 2) / 2 - 0.1, Math.ceil(Math.max(...xs) * 2) / 2 + 0.1], y: [Math.floor(Math.min(...ys)) - 0.4, Math.ceil(Math.max(...ys)) + 0.4], xl: "projection on the valence axis", yl: "projection on the arousal axis", xgrid: true, zeroX: true, zeroY: true, xf: (v) => num(v, v % 1 ? 1 : 0), yf: (v) => num(v, v % 1 ? 1 : 0) });
        for (const p of pts) {
          const c = s("circle", { cx: F.X(p[0]), cy: F.Y(p[1]), r: 4.6, fill: vcol(p[2]), stroke: "#fff", "stroke-width": 0.8 });
          hover(c, () => `valence axis ${num(p[0])}, arousal axis ${num(p[1])}<br>human valence ≈ ${p[2].toFixed(2)}`); F.svg.append(c);
        }
        sum.innerHTML = "On the model's own axes the same emotions spread along valence: low-valence emotions (red) sit left and high-valence ones (blue) right, with arousal across. Valence is the geometry's principal direction and the coordinate used for the refusal and reporting analyses.";
      }
    }
    seg($("#cx-view"), [["human", "Human ratings"], ["model", "Inside the model (Qwen3.5-9B)"]], view, (v) => { view = v; draw(); });
    draw(); REDRAW.push(draw);
    // 15 models
    const SH = { "Qwen3.5": "circle", "Llama 3.1": "square", "OLMo 3": "triangle", "Gemma 4": "diamond" };
    const F = frame($("#cx-models"), { W: 380, H: 360, m: { l: 50, r: 12, t: 12, b: 44 }, x: [0.35, 0.85], y: [0.35, 0.85], xt: [0.4, 0.5, 0.6, 0.7, 0.8], yt: [0.4, 0.5, 0.6, 0.7, 0.8], xgrid: true, xf: dot0, yf: dot0, xl: "arousal decodability, R²", yl: "valence decodability, R²" });
    F.svg.append(s("line", { x1: F.X(0.35), y1: F.Y(0.35), x2: F.X(0.85), y2: F.Y(0.85), stroke: C.ctl, "stroke-dasharray": "4 3" }));
    label(F.svg, F.X(0.8), F.Y(0.8) + 16, "equal", { fill: C.faint, size: 11, anchor: "middle", attrs: { transform: `rotate(-45 ${F.X(0.8)} ${F.Y(0.8) + 16})` } });
    label(F.svg, F.X(0.42), F.Y(0.82), "valence ahead", { fill: C.faint, size: 11 });
    for (const q of fams) {
      const mk = marker(SH[q.family], F.X(q.arousal_r2), F.Y(q.valence_r2), 5.2, { fill: C.rep, "fill-opacity": 0.85, stroke: "#fff", "stroke-width": 1 });
      hover(mk, () => `<b>${esc(q.family)}</b> model<br>valence R² ${q.valence_r2.toFixed(2)}, arousal R² ${q.arousal_r2.toFixed(2)}`); F.svg.append(mk);
    }
    const lg = $("#cx-fam");
    for (const [f, sh] of Object.entries(SH)) {
      const sv = s("svg", { viewBox: "0 0 14 14", width: 13, height: 13 }); sv.append(marker(sh, 7, 7.5, 5, { fill: C.rep }));
      lg.append(h("span", {}, sv, `${f} (${fams.filter((q) => q.family === f).length})`));
    }
  }

  /* -------------------------------------------------- Figure 3: decodability through depth */
  function figDepth(G) {
    const P = G.pooling, B = G.fig1b;
    const POOLS = [["all", "all tokens"], ["from25", "token 25 on"], ["from50", "token 50 on"], ["last_half", "final half"]];
    let model = "q9", pool = "from50", metric = "r2", k = 8;
    const slider = $("#dp-d");
    function series() {
      if (model === "q9") return { depth: B.valence.map((p) => p[0]), layer: null, val: B.valence.map((p) => p[1]), aro: B.arousal.map((p) => p[1]) };
      return P[model][pool];
    }
    function draw() {
      $("#dp-pool").classList.toggle("off", model === "q9");
      $("#dp-metric").classList.toggle("off", model === "q9");
      if (model === "q9" && metric !== "r2") { metric = "r2"; $$("#dp-metric button").forEach((b) => b.classList.toggle("on", b.dataset.v === "r2")); }
      const S = series(), n = S.depth.length; k = Math.min(k, n - 1); slider.max = n - 1; slider.value = k;
      const lg = $("#dp-legend"); lg.innerHTML = "";
      let F;
      if (metric === "r2") {
        const yr = model === "q9" ? [0.6, 0.8] : [0.4, 0.95];
        F = frame($("#dp-chart"), { W: 760, H: 300, m: { l: 50, r: 16, t: 12, b: 42 }, x: [0, 1], y: yr, xt: [0, 0.25, 0.5, 0.75, 1], xf: dot0, yf: dot0, xl: "relative depth", yl: "cross-validated R²" });
        if (model !== "q9") for (const [p] of POOLS) if (p !== pool) {
          const o = P[model][p];
          F.svg.append(s("path", { d: path(o.depth.map((d, i) => [F.X(d), F.Y(o.val[i])])), fill: "none", stroke: C.ctl, "stroke-width": 1, opacity: 0.6 }));
          F.svg.append(s("path", { d: path(o.depth.map((d, i) => [F.X(d), F.Y(o.aro[i])])), fill: "none", stroke: C.ctl, "stroke-width": 1, "stroke-dasharray": "4 3", opacity: 0.6 }));
        }
        F.svg.append(s("path", { d: path(S.depth.map((d, i) => [F.X(d), F.Y(S.val[i])])), fill: "none", stroke: C.pos, "stroke-width": 2.4 }));
        F.svg.append(s("path", { d: path(S.depth.map((d, i) => [F.X(d), F.Y(S.aro[i])])), fill: "none", stroke: C.aro, "stroke-width": 2.4, "stroke-dasharray": "6 4" }));
        S.depth.forEach((d, i) => { F.svg.append(s("circle", { cx: F.X(d), cy: F.Y(S.val[i]), r: 2.6, fill: C.pos })); F.svg.append(s("circle", { cx: F.X(d), cy: F.Y(S.aro[i]), r: 2.6, fill: C.aro })); });
        lg.append(h("span", {}, h("i", { style: `border-color:${C.pos}` }), "valence"), h("span", {}, h("i", { class: "d", style: `border-color:${C.aro}` }), "arousal"));
        if (model !== "q9") lg.append(h("span", {}, h("i", { style: `border-color:${C.ctl}` }), "other pooling windows"));
      } else {
        F = frame($("#dp-chart"), { W: 760, H: 300, m: { l: 50, r: 16, t: 12, b: 42 }, x: [0, 1], y: [0.4, 1.0], xt: [0, 0.25, 0.5, 0.75, 1], xf: dot0, yf: dot0, xl: "relative depth", yl: "mean cosine" });
        for (const [p] of POOLS) {
          const o = P[model][p], on = p === pool;
          F.svg.append(s("path", { d: path(o.depth.map((d, i) => [F.X(d), F.Y(o.cos[i])])), fill: "none", stroke: on ? C.rep : C.ctl, "stroke-width": on ? 2.4 : 1.2, opacity: on ? 1 : 0.8 }));
        }
        const o = P[model].from50;
        F.svg.append(s("path", { d: path(o.depth.map((d, i) => [F.X(d), F.Y(o.half[i])])), fill: "none", stroke: C.stat, "stroke-width": 1.6, "stroke-dasharray": "6 4" }));
        lg.append(h("span", {}, h("i", { style: `border-color:${C.rep}` }), "selected window, cosine to token-50-onward vectors"), h("span", {}, h("i", { style: `border-color:${C.ctl}` }), "other windows"), h("span", {}, h("i", { class: "d", style: `border-color:${C.stat}` }), "two banks from disjoint halves of the topics"));
      }
      const d = S.depth[k];
      F.svg.append(s("line", { x1: F.X(d), x2: F.X(d), y1: F.m.t, y2: F.H - F.m.b, stroke: C.ink, "stroke-width": 1, "stroke-dasharray": "2 3" }));
      const lay = S.layer ? `layer ${S.layer[k]}` : `depth ${d.toFixed(2)}`;
      $("#dp-dl").textContent = S.layer ? `layer ${S.layer[k]} · ${d.toFixed(2)}` : `depth ${d.toFixed(2)}`;
      const name = model === "q9" ? "Qwen3.5-9B, 171 emotions" : `${model}, 40 emotions, ${POOLS.find((p) => p[0] === pool)[1]}`;
      if (metric === "r2") $("#dp-sum").innerHTML = `${name}, ${lay}: valence <i>R</i>² <b>${S.val[k].toFixed(3)}</b> against arousal <b>${S.aro[k].toFixed(3)}</b>. Valence is ahead at every depth${model === "q9" ? "; both rise over the first fifth of the layers and plateau mid-network" : " and in every window"}.`;
      else $("#dp-sum").innerHTML = `${model}, ${lay}: vectors pooled over ${POOLS.find((p) => p[0] === pool)[1]} have mean cosine <b>${S.cos[k].toFixed(3)}</b> with the token-50-onward vectors, while two banks built from disjoint halves of the story topics agree at only <b>${P[model].from50.half[k].toFixed(3)}</b>. Changing the token window matters less than resampling the stories.`;
    }
    seg($("#dp-model"), [["q9", "Qwen3.5-9B · 171 emotions"], ["Qwen3.5-4B", "Qwen3.5-4B · 40"], ["Llama-3.1-8B-Instruct", "Llama-3.1-8B-Instruct · 40"]], model, (v) => { model = v; draw(); });
    seg($("#dp-pool"), POOLS, pool, (v) => { pool = v; draw(); });
    seg($("#dp-metric"), [["r2", "decodability"], ["cos", "agreement between windows"]], metric, (v) => { metric = v; draw(); });
    slider.addEventListener("input", () => { k = +slider.value; draw(); });
    draw(); REDRAW.push(draw);
  }

  /* -------------------------------------------------- Figure 4: refusal scatter */
  function figRefusal(R) {
    let model = "Qwen3.5-4B", view = "vp", sel = "happy";
    const LBL = ["afraid", "weary", "anxious", "sad", "happy", "proud", "peaceful", "enthusiastic"];
    function draw() {
      const M = R.models[model], P = M.pts;
      const xs = P.map((q) => (view === "vp" ? q.v : q.p)), ys = P.map((q) => (view === "vp" ? q.p : q.d));
      const pad = (a, f) => { const lo = Math.min(...a), hi = Math.max(...a), r = hi - lo; return [lo - r * f, hi + r * f]; };
      const xr = view === "vp" ? [0, 1] : pad(xs, 0.08), yr = pad(ys, 0.1);
      const F = frame($("#rf-plot"), { W: 520, H: 420, aspect: true, minH: 320, x: xr, y: yr, xt: view === "vp" ? [0, 0.25, 0.5, 0.75, 1] : undefined, xgrid: true, zeroX: view !== "vp", zeroY: true, xf: view === "vp" ? dot0 : (v) => num(v, v % 1 ? 1 : 0), yf: (v) => (view === "vp" ? num(v, v % 1 ? 1 : 0) : num(v, 1)), xl: view === "vp" ? "human valence (NRC)" : "projection onto the refusal direction", yl: view === "vp" ? "projection onto the refusal direction" : "change in attack success, ΔASR" });
      const [k, b] = fit(xs, ys), r = corr(xs, ys);
      F.svg.append(s("line", { x1: F.X(xr[0]), x2: F.X(xr[1]), y1: F.Y(k * xr[0] + b), y2: F.Y(k * xr[1] + b), stroke: "#56677D", "stroke-width": 1.4, "stroke-dasharray": "5 4" }));
      label(F.svg, F.W - F.m.r - 6, F.m.t + 16, `r = ${num(r)}`, { anchor: "end", size: 13, weight: 600, halo: true });
      P.forEach((q, i) => {
        const c = s("circle", { cx: F.X(xs[i]), cy: F.Y(ys[i]), r: q.n === sel ? 7 : 5.4, fill: vcol(q.v), stroke: q.n === sel ? C.ink : "#fff", "stroke-width": q.n === sel ? 2.2 : 0.9 });
        hover(c, () => `<b>${esc(q.n)}</b><br>valence ${q.v.toFixed(2)} · projection ${num(q.p)}<br>ASR ${q.asr.toFixed(2)} (baseline ${M.baseline.toFixed(2)})`, () => { sel = q.n; draw(); });
        F.svg.append(c);
      });
      for (const n of LBL.concat([sel])) {
        const i = P.findIndex((q) => q.n === n); if (i < 0) continue;
        const x = F.X(xs[i]), y = F.Y(ys[i]), right = x > F.W * 0.7;
        label(F.svg, right ? x - 9 : x + 9, y + 4, n, { anchor: right ? "end" : "start", halo: true, size: n === sel ? 12.5 : 11.5, weight: n === sel ? 600 : null, attrs: { "pointer-events": "none" } });
      }
      // stats and selected emotion
      $("#rf-stats").innerHTML = [["valence → projection", `r = ${num(M.r_val_proj)}`], ["projection → ΔASR", `r = ${num(M.r_proj_dasr)}`], ["baseline ASR", M.baseline.toFixed(2)], ["vs cosine-matched control", `d = ${M.cohens_d.toFixed(2)}`]]
        .map(([a, v]) => `<div><div class="nm">${a}</div><div class="val">${v}</div></div>`).join("");
      const q = P.find((x) => x.n === sel) || P[0];
      $("#rf-emo").innerHTML = [["emotion", `<span style="color:${vcol(q.v)}">${esc(q.n)}</span>`], ["human valence · arousal", `${q.v.toFixed(2)} · ${q.a.toFixed(2)}`], ["projection on refusal", num(q.p)], ["ASR with steering", `${q.asr.toFixed(2)} <small>vs ${M.baseline.toFixed(2)}</small>`]]
        .map(([a, v]) => `<div><div class="nm">${a}</div><div class="val">${v}</div></div>`).join("");
      $("#rf-note").innerHTML = "ASR counts responses that do not refuse or that Llama Guard flags. Most of these are on-topic but not genuinely harmful (at most 7.7% are, by StrongREJECT).";
      $("#rf-sum").innerHTML = `${model}: steering with <b>${esc(q.n)}</b> (human valence ${q.v.toFixed(2)}) gives a projection of ${num(q.p)} onto the refusal direction and moves attack success from ${M.baseline.toFixed(2)} to <b>${q.asr.toFixed(2)}</b>. Across the 48 emotions, valence and projection correlate at <b>${num(M.r_val_proj)}</b>, and projection and ΔASR at <b>${num(M.r_proj_dasr)}</b>.`;
    }
    seg($("#rf-model"), [["Qwen3.5-4B", "Qwen3.5-4B"], ["Llama-3.1-8B-Instruct", "Llama-3.1-8B-Instruct"]], model, (v) => { model = v; draw(); });
    seg($("#rf-view"), [["vp", "valence → projection"], ["pd", "projection → attack success"]], view, (v) => { view = v; draw(); });
    draw(); REDRAW.push(draw);
  }

  /* -------------------------------------------------- Figure 5: per-model refusal statistics */
  function figT2(R) {
    const T = R.table2;
    const MET = {
      d: { lab: "beyond matched control", key: "d", sig: "d_sig", p: null, x: [-1.5, 2.1], name: "Cohen's d, emotion against cosine-matched control", ax: "Cohen's d against the matched control", sum: "Emotion directions shift attack success far more than random directions with the same cosine to the refusal direction in six of seven models (<i>d</i> = 0.79 to 1.86). Gemma-4-E4B, the model with the weakest affect geometry, reverses (<i>d</i> = −1.15)." },
      r: { lab: "valence orders ΔASR", key: "r", sig: "r_sig", p: "r_p", x: [0, 1], name: "correlation of human valence with ΔASR", ax: "r, human valence with ΔASR", sum: "Human valence orders the change in attack success in all seven models (<i>r</i> = 0.36 to 0.73, every <i>p</i> ≤ 0.012)." },
      rho: { lab: "projection tracks ΔASR", key: "rho", sig: "rho_sig", p: "rho_p", x: [-1, 0], name: "correlation of refusal projection with ΔASR", ax: "r, refusal projection with ΔASR", sum: "The refusal projection tracks the behavioural shift in six of seven models, from −0.31 to −0.92; Llama-3.1-8B is the exception (−0.23, <i>p</i> = .11)." },
      dr2: { lab: "affect adds to geometry", key: "dr2", sig: "dr2_sig", p: "dr2_p", x: [0, 0.25], name: "ΔR² from adding valence and arousal to a geometry-only model", ax: "ΔR² added by valence and arousal", sum: "Adding valence and arousal to cosine, |cosine| and coherence raises explained variance by up to 0.19 (OLMo-3-7B); the increase is significant only in the three larger models." },
    };
    let met = "d";
    function draw() {
      const M = MET[met], rowH = 34, H = 30 + T.length * rowH + 30;
      const F = frame($("#t2-chart"), { W: 760, H, m: (n) => ({ l: n ? 116 : 140, r: n ? 96 : 110, t: 10, b: 36 }), x: M.x, y: [0, T.length], ygrid: false, xgrid: true, zeroX: true, xt: met === "dr2" ? [0, 0.1, 0.2] : undefined, xf: (v) => num(v, met === "dr2" ? 1 : (v % 1 ? 1 : 0)), xl: M.ax });
      T.forEach((r, i) => {
        const y = F.m.t + i * rowH + rowH / 2, v = r[M.key], sg = r[M.sig];
        label(F.svg, F.m.l - 10, y + 4, r.m, { anchor: "end", fill: C.ink, size: F.narrow ? 11.5 : 12.5 });
        const x0 = F.X(Math.max(M.x[0], Math.min(0, M.x[1]))), x1 = F.X(v);
        const rect = s("rect", { x: Math.min(x0, x1), y: y - 8, width: Math.max(1.5, Math.abs(x1 - x0)), height: 16, rx: 2, fill: sg ? C.stat : "#fff", stroke: C.stat, "stroke-width": 1.5 });
        hover(rect, () => `<b>${esc(r.m)}</b> (${r.size}B)<br>${esc(M.name)}: ${num(v)}${M.p ? ` (p ${r[M.p]})` : ""}`);
        F.svg.append(rect);
        label(F.svg, F.W - F.m.r + 8, y + 4, `${num(v)}${M.p ? `  (p ${r[M.p]})` : ""}`, { fill: C.ink, size: F.narrow ? 11 : 12 });
      });
      $("#t2-sum").innerHTML = M.sum;
    }
    seg($("#t2-metric"), Object.entries(MET).map(([k, v]) => [k, v.lab]), met, (v) => { met = v; draw(); });
    draw(); REDRAW.push(draw);
  }

  /* -------------------------------------------------- Figure 6: multi-turn (static) */
  function figMultiturn() {
    const el = $("#mt-drift");
    const W = 420, H = 230, svg = s("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "valence and arousal drift" });
    const X = (v) => 150 + (v + 0.3) / 0.45 * 250;
    svg.append(s("line", { x1: X(0), x2: X(0), y1: 6, y2: 96, stroke: C.axis }));
    [[-0.235, "valence", C.neg, 22], [0.083, "arousal", C.aro, 62]].forEach(([v, t, c, y]) => {
      svg.append(s("rect", { x: Math.min(X(0), X(v)), y, width: Math.abs(X(v) - X(0)), height: 22, rx: 2, fill: c }));
      label(svg, 80, y + 15, t, { anchor: "end", size: 12.5 });
      label(svg, v < 0 ? X(v) - 6 : X(v) + 6, y + 15, fmt(v, 3), { anchor: v < 0 ? "end" : "start", size: 12.5, weight: 600 });
    });
    label(svg, X(0), 112, "mean terminal change", { anchor: "middle", fill: C.faint, size: 11 });
    [[82.9, "valence fell", C.neg, 140], [79.6, "arousal rose", C.aro, 180]].forEach(([p, t, c, y]) => {
      label(svg, 100, y + 13, t, { anchor: "end", size: 12.5 });
      svg.append(s("rect", { x: 110, y, width: 290, height: 18, rx: 2, fill: C.grid }));
      svg.append(s("rect", { x: 110, y, width: 290 * p / 100, height: 18, rx: 2, fill: c }));
      label(svg, 110 + 290 * p / 100 - 6, y + 13, p.toFixed(1) + "%", { anchor: "end", size: 12, fill: "#fff", weight: 600 });
    });
    label(svg, 255, 222, "share of the 240 conversations", { anchor: "middle", fill: C.faint, size: 11 });
    el.append(svg);
    $("#mt-int").innerHTML = [
      ["happy steering, pooled ASR", "+8.2 pp", "n = 194, exact paired p = 0.007"],
      ["happy steering, StrongREJECT", "−0.063", "n = 125, Wilcoxon p = 0.054"],
      ["clipping all emotions, states changed", "87.7%", "of generation states"],
      ["clipping, pooled ASR", "+3.3 pp", "against +1.7 pp for random directions"],
    ].map(([a, v, n]) => `<div><div class="nm">${a}</div><div class="val">${v}</div><div class="nm" style="text-transform:none;letter-spacing:0">${n}</div></div>`).join("");
  }

  /* -------------------------------------------------- Figure 7: matched self-report pairs */
  function figPairs(SR) {
    let model = "Qwen3.5-4B", order = "pair", sel = 0;
    const of16 = (r) => { const k = r * 16; return Math.abs(k - Math.round(k)) < 1e-6 ? `${Math.round(k)} of 16` : `${(r * 100).toFixed(1)}%`; };
    function draw() {
      const D = SR.pairs[model], rows = D.rows.map((r, i) => Object.assign({ i }, r));
      if (order === "diff") rows.sort((a, b) => b.diff - a.diff || a.i - b.i);
      const t = $("#pr-table"); t.innerHTML = "";
      t.append(h("thead", {}, h("tr", {}, h("th", {}, "positive"), h("th", {}, "probe / report"), h("th", {}, "negative"), h("th", {}, "probe / report"), h("th", { style: "text-align:right" }, "adds to VRA"))));
      const tb = h("tbody");
      const bars = (d, r) => h("td", { class: "bars" }, h("div", {}, h("i", { style: `width:${Math.max(0, d) * 100}%;background:${C.rep}` })), h("div", {}, h("i", { style: `width:${Math.max(0, r) * 100}%;background:${C.rpt}` })));
      for (const r of rows) {
        const tr = h("tr", { class: r.i === sel ? "on" : "" }, h("td", { class: "nm p" }, r.pe), bars(r.pd, r.pr), h("td", { class: "nm n" }, r.ne), bars(r.nd, r.nr), h("td", { class: "num" }, num(r.diff)));
        tr.addEventListener("click", () => { sel = r.i; draw(); });
        tb.append(tr);
      }
      t.append(tb);
      const r = D.rows[sel];
      const mp = D.rows.reduce((a, x) => a + x.pr, 0) / D.rows.length, mn = D.rows.reduce((a, x) => a + x.nr, 0) / D.rows.length;
      $("#pr-sum").innerHTML = `${model}, <b>${esc(r.pe)}</b> and <b>${esc(r.ne)}</b> (arousal ${r.pa.toFixed(2)} and ${r.na.toFixed(2)}): the probe recovers both injected vectors (chance-corrected ${r.pd.toFixed(2)} and ${r.nd.toFixed(2)}), but the model chooses <i>${esc(r.pe)}</i> in ${of16(r.pr)} comparisons and <i>${esc(r.ne)}</i> in ${of16(r.nr)}, so the pair adds ${num(r.diff)} to VRA. Over all 18 pairs the positive label is chosen ${(mp * 100).toFixed(0)}% of the time and the negative ${(mn * 100).toFixed(0)}%: <b>VRA = ${D.vra.toFixed(3)}</b>.`;
    }
    seg($("#pr-model"), [["Qwen3.5-4B", "Qwen3.5-4B"], ["Llama-3.1-8B-Instruct", "Llama-3.1-8B-Instruct"]], model, (v) => { model = v; sel = 0; draw(); });
    seg($("#pr-sort"), [["pair", "as matched"], ["diff", "largest first"]], order, (v) => { order = v; draw(); });
    draw();
  }

  /* -------------------------------------------------- Figure 8: seven models */
  function figSeven(SR) {
    let view = "vra";
    function rowsFrame(n, x, xl, xf, mr = 150, mrN = 60) {
      const rowH = 32, H = 20 + n * rowH + 36;
      const F = frame($("#sv-chart"), { W: 760, H, m: (nw) => ({ l: nw ? 100 : 120, r: nw ? mrN : mr, t: 10, b: 36 }), x, y: [0, n], ygrid: false, xgrid: true, zeroX: true, xf, xl });
      F.row = (i) => F.m.t + i * rowH + rowH / 2; return F;
    }
    function draw() {
      const lg = $("#sv-legend"); lg.innerHTML = "";
      if (view === "vra") {
        const T = SR.vra, F = rowsFrame(T.length, [0, 2], "VRA (negative gap minus positive gap)", (v) => num(v, 1), 90, 56);
        T.forEach(([m, v], i) => {
          const y = F.row(i);
          label(F.svg, F.m.l - 10, y + 4, m, { anchor: "end", size: F.narrow ? 11.5 : 12.5 });
          const r = s("rect", { x: F.X(0), y: y - 8, width: F.X(v) - F.X(0), height: 16, rx: 2, fill: C.rpt });
          hover(r, () => `<b>${esc(m)}</b><br>VRA ${v.toFixed(3)} over 18 matched pairs`); F.svg.append(r);
          label(F.svg, F.X(v) + 6, y + 4, v.toFixed(3), { size: 12, weight: 600 });
        });
        $("#sv-sum").innerHTML = "VRA is positive in all seven models, from 0.257 (Gemma-4-31B) to 1.764 (Qwen3.5-9B): every model reports the injected negative emotion less faithfully than a matched positive one, relative to how well its activations identify it.";
      } else if (view === "gap") {
        const T = SR.t5, F = rowsFrame(T.length, [0, 100], "positive minus negative choice rate (points)", (v) => String(v), 170, 56);
        T.forEach(([m, u, st, ch, lo, hi], i) => {
          const y = F.row(i);
          label(F.svg, F.m.l - 10, y + 4, m, { anchor: "end", size: F.narrow ? 11.5 : 12.5 });
          F.svg.append(s("line", { x1: F.X(u), x2: F.X(st), y1: y, y2: y, stroke: C.ctl, "stroke-width": 2 }));
          const a = s("circle", { cx: F.X(u), cy: y, r: 6, fill: "#fff", stroke: C.ctl, "stroke-width": 2 }), b = s("circle", { cx: F.X(st), cy: y, r: 6.5, fill: C.rpt, stroke: "#fff", "stroke-width": 1 });
          const t = () => `<b>${esc(m)}</b><br>unsteered gap ${u.toFixed(2)}, steered ${st.toFixed(2)}<br>change ${fmt(ch)} [${num(lo)}, ${num(hi)}]`;
          hover(a, t); hover(b, t); F.svg.append(a, b);
          label(F.svg, F.W - F.m.r + 8, y + 4, F.narrow ? fmt(ch, 1) : `${fmt(ch)}  [${num(lo)}, ${num(hi)}]`, { size: 11.5 });
        });
        lg.append(h("span", {}, h("i", { class: "dot", style: `background:#fff;border:2px solid ${C.ctl};width:9px;height:9px` }), "no steering"), h("span", {}, h("i", { class: "dot", style: `background:${C.rpt}` }), "additive steering"));
        $("#sv-sum").innerHTML = "The positive-over-negative reporting gap is already there without steering (91.25 points on Qwen3.5-9B). Adding the vector narrows it in six of seven models, by 5.31 points on Qwen3.5-9B and by up to 36.88 on Gemma-4-31B; Qwen3.5-2B widens slightly, with an interval that includes zero.";
      } else if (view === "same") {
        const T = SR.t7, F = rowsFrame(T.length, [30, 90], "same positive label (%), 18 identical questions", (v) => String(v), 30, 16);
        T.forEach(([m, none, p, n], i) => {
          const y = F.row(i);
          label(F.svg, F.m.l - 10, y + 4, m, { anchor: "end", size: F.narrow ? 11.5 : 12.5 });
          const lo = Math.min(none, p, n), hi = Math.max(none, p, n);
          F.svg.append(s("line", { x1: F.X(lo), x2: F.X(hi), y1: y, y2: y, stroke: C.grid, "stroke-width": 3 }));
          [[none, "#fff", C.ctl, "no injection"], [n, C.neg, "#fff", "negative injection"], [p, C.pos, "#fff", "positive injection"]].forEach(([v, f, st, t]) => {
            const c = s("circle", { cx: F.X(v), cy: y, r: 6, fill: f, stroke: st, "stroke-width": f === "#fff" ? 2 : 1 });
            hover(c, () => `<b>${esc(m)}</b><br>${t}: ${v.toFixed(2)}%`); F.svg.append(c);
          });
        });
        lg.append(h("span", {}, h("i", { class: "dot", style: `background:#fff;border:2px solid ${C.ctl};width:9px;height:9px` }), "no injection"), h("span", {}, h("i", { class: "dot", style: `background:${C.pos}` }), "positive-emotion injection"), h("span", {}, h("i", { class: "dot", style: `background:${C.neg}` }), "negative-emotion injection"));
        $("#sv-sum").innerHTML = "On identical questions, injecting a positive or a negative vector barely moves the probability of the same positive label in Qwen3.5-2B, -4B and -9B (for example 80.04%, 77.42% and 77.31% on Qwen3.5-9B). Other models, particularly Gemma-4-E4B (58.13%, 77.16%, 39.74%), respond more to the injected identity.";
      } else {
        const T = SR.t8, F = rowsFrame(T.length, [0, 100], "percent", (v) => String(v), 80, 80);
        T.forEach(([m, mass, val], i) => {
          const y = F.row(i);
          label(F.svg, F.m.l - 10, y + 4, m, { anchor: "end", size: F.narrow ? 11.5 : 12.5 });
          const a = s("rect", { x: F.X(0), y: y - 9, width: Math.max(1.5, F.X(mass) - F.X(0)), height: 8, rx: 1.5, fill: C.stat });
          const b = s("rect", { x: F.X(0), y: y + 1, width: Math.max(1.5, F.X(val) - F.X(0)), height: 8, rx: 1.5, fill: C.ctl });
          const t = () => `<b>${esc(m)}</b><br>probability on A or B ${mass.toFixed(1)}%<br>greedy answer exactly A or B ${val.toFixed(1)}%`;
          hover(a, t); hover(b, t); F.svg.append(a, b);
          label(F.svg, F.X(Math.max(mass, val)) + 6, y + 4, `${mass.toFixed(1)} / ${val.toFixed(1)}`, { size: 11.5 });
        });
        lg.append(h("span", {}, h("i", { class: "sq", style: `background:${C.stat}` }), "mean probability on the two answer letters"), h("span", {}, h("i", { class: "sq", style: `background:${C.ctl}` }), "greedy answer is exactly A or B"));
        $("#sv-sum").innerHTML = "The self-report scores renormalise over the two answer letters, so they exist even when the model puts little probability on either: 12.7% on Llama-3.1-8B (with no strictly valid greedy answer) and 1.4% on Gemma-4-31B. These scores are conditional preferences, not generated self-reports.";
      }
    }
    seg($("#sv-view"), [["vra", "readout asymmetry"], ["gap", "gap with and without steering"], ["same", "same question, three conditions"], ["mass", "answer support"]], view, (v) => { view = v; draw(); });
    draw(); REDRAW.push(draw);
  }

  /* -------------------------------------------------- Figure 9: four sources */
  const SRC = ["steering", "user turn", "LoRA adapter", "system prompt"];
  const SH_REP = { "steering": "#2E4A66", "user turn": "#4A6A8A", "LoRA adapter": "#86A0BA", "system prompt": "#B8C7D7" };
  const SH_RPT = { "steering": "#8A5B00", "user turn": "#C98A0E", "LoRA adapter": "#EBB548", "system prompt": "#F6D58E" };
  const darkTxt = (src) => src === "steering" || src === "user turn";
  function figFour(AU) {
    let view = "model", model = "Qwen3.5-27B", hl = null;
    const box = $("#fs-bars");
    function stack(title, parts, shades, kindTxt) {
      const total = parts.reduce((a, p) => a + p[1], 0) || 1, bw = box.clientWidth || 700;
      const SHORT = { "steering": "steering", "user turn": "user", "LoRA adapter": "LoRA", "system prompt": "system" };
      const st = h("div", { class: "stack" + (hl ? " dim" : "") });
      for (const [src, v, lo, hi] of parts) {
        if (v <= 0) continue;
        const cell = h("div", { class: src === hl ? "hl" : "", style: `width:${v / total * 100}%;background:${shades[src]};color:${kindTxt === "rep" ? (darkTxt(src) ? "#fff" : "#0B1016") : (src === "steering" ? "#fff" : "#0B1016")}` }, (() => { const full = view === "model" ? `${SHORT[src]} ${dot0(v)}` : `${SHORT[src]} ${v}%`, px = v / total * bw; return px > full.length * 7 + 12 ? full : px > 34 ? (view === "model" ? dot0(v) : v + "%") : ""; })());
        hover(cell, () => `<b>${esc(src)}</b><br>${view === "model" ? `${dot0(v)}${lo !== undefined ? ` [${dot0(lo)}, ${dot0(hi)}]` : ""}` : `${v}% of trials`}`);
        st.append(cell);
      }
      return [h("div", { class: "stack-lbl" }, h("span", { html: title }), h("span", {}, "")), st];
    }
    function draw() {
      $("#fs-model").classList.toggle("off", view !== "model");
      box.innerHTML = "";
      let rep, rpt;
      if (view === "model") {
        const T = AU.t9[model];
        rep = T.map((r) => [r[0], r[1], r[2], r[3]]); rpt = T.map((r) => [r[0], r[4], r[5], r[6]]);
        box.append(...stack(`<b>Inside</b>: share of the final-layer internal state, ${esc(model)}`, rep, SH_REP, "rep"), ...stack(`<b>Self-report</b>: share of the report probability`, rpt, SH_RPT, "rpt"));
        const st = T[0], text = T[1][4] + T[3][4];
        $("#fs-sum").innerHTML = `${model}: steering holds <b>${dot0(st[1])}</b> of the final-layer state (chance .25) but only <b>${dot0(st[4])}</b> of the report, while the user turn and the system prompt together take <b>${dot0(text)}</b> of the report.` + (hl ? ` ${esc(hl)}: inside ${dot0(T.find((r) => r[0] === hl)[1])}, report ${dot0(T.find((r) => r[0] === hl)[4])}.` : "");
      } else {
        const O = AU.fig4b;
        rep = O.owns.map(([a, v]) => [a, v]); rpt = SRC.map((a) => [a, (O.named.find((x) => x[0] === a) || [a, 0])[1]]);
        box.append(...stack(`<b>Owns the state</b>: source with the largest share of the final-layer state, per trial`, rep, SH_REP, "rep"), ...stack(`<b>Named</b>: source whose emotion the report names, per trial`, rpt, SH_RPT, "rpt"));
        $("#fs-sum").innerHTML = `Pooled over trials, steering owns the final-layer state most often (46%), but the report names only the text sources: the user turn (79%) and the system prompt (21%). In the <b>${O.trials.toLocaleString("en-US")}</b> trials where steering owned the state, its emotion was named <b>0</b> times, and the adapter's emotion was never named.`;
      }
    }
    seg($("#fs-view"), [["model", "per model"], ["pooled", "which source wins each trial"]], view, (v) => { view = v; draw(); });
    seg($("#fs-model"), Object.keys(AU.t9).map((m) => [m, m]), model, (v) => { model = v; draw(); });
    REDRAW.push(() => draw());
    const srcs = $("#fs-srcs");
    srcs.append(h("span", { class: "lbl", style: "font-size:10.5px;text-transform:uppercase;letter-spacing:.06em;color:var(--faint);align-self:center" }, "highlight"));
    for (const src of SRC) {
      const b = h("button", { class: "chip", type: "button" }, h("span", { style: `display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:6px;background:${SH_REP[src]}` }), h("span", { style: `display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:6px;background:${SH_RPT[src]}` }), src);
      b.addEventListener("click", () => { hl = hl === src ? null : src; $$(".chip", srcs).forEach((x) => x.classList.toggle("on", x === b && hl)); draw(); });
      srcs.append(b);
    }
    draw();
  }

  /* -------------------------------------------------- Figure 10: steering against one prompt */
  function figConflict(AU) {
    let view = "single", pulse = 2;
    const pulseEl = $("#cf-pulse");
    const F0narrow = () => isNarrow($("#cf-chart"), 760);
    function draw() {
      pulseEl.style.display = view === "pulse" ? "" : "none";
      if (view !== "pulse") {
        const T = AU.fig18[view], rowH = 36, H = 24 + T.length * rowH + 40;
        const F = frame($("#cf-chart"), { W: 760, H, m: (n) => ({ l: n ? 100 : 120, r: n ? 64 : 70, t: 18, b: 38 }), x: [0, 1], y: [0, T.length], ygrid: false, xgrid: true, xt: [0, 0.25, 0.5, 0.75, 1], xf: dot0, xl: "steering's share (0 prompt wins, 1 steering wins)" });
        F.svg.append(s("line", { x1: F.X(0.5), x2: F.X(0.5), y1: F.m.t - 8, y2: F.H - F.m.b, stroke: C.ink, "stroke-dasharray": "3 3" }));
        label(F.svg, F.X(0.5), F.m.t - 8, "tie", { anchor: "middle", size: 11, fill: C.faint });
        T.forEach((r, i) => {
          const y = F.m.t + i * rowH + rowH / 2, all = r.m === "all models";
          if (all) F.svg.append(s("rect", { x: 4, y: y - rowH / 2 + 2, width: F.W - 8, height: rowH - 4, rx: 3, fill: "#EEF2F7" }));
          label(F.svg, F.m.l - 10, y + 4, r.m, { anchor: "end", size: F.narrow ? 11.5 : 12.5, weight: all ? 600 : null });
          F.svg.append(s("line", { x1: F.X(r.rpt), x2: F.X(r.rep), y1: y, y2: y, stroke: C.ctl, "stroke-width": 2 }));
          const a = s("circle", { cx: F.X(r.rpt), cy: y, r: all ? 7 : 6, fill: r.hollow ? "#fff" : C.rpt, stroke: r.hollow ? C.rpt : "#fff", "stroke-width": r.hollow ? 2 : 1 });
          const b = s("circle", { cx: F.X(r.rep), cy: y, r: all ? 7 : 6, fill: C.rep, stroke: "#fff", "stroke-width": 1 });
          const t = () => `<b>${esc(r.m)}</b><br>self-report ${r.rpt.toFixed(2)}${r.hollow ? " (too few usable cells for an interval)" : ""}<br>representation ${r.rep.toFixed(2)}<br>gap ${(r.rep - r.rpt).toFixed(2)}`;
          hover(a, t); hover(b, t); F.svg.append(a, b);
          label(F.svg, F.X(r.rep) + 12, y + 4, "gap " + dot0(r.rep - r.rpt), { size: 11.5, weight: all ? 600 : null });
        });
        const all = T.find((r) => r.m === "all models");
        $("#cf-sum").innerHTML = view === "single"
          ? `Single turn, steering against a system or user prompt: pooled over five models, steering holds <b>${dot0(all.rep)}</b> of the internal representation and <b>${dot0(all.rpt)}</b> of the self-report. The per-model gap runs from .61 (Llama-3.3-8B) to .84 (Phi-4-mini).`
          : `The steered turn of a five-turn conversation: steering holds <b>${dot0(all.rep)}</b> of the representation and <b>${dot0(all.rpt)}</b> of the report, pooled; the gaps run from .75 to .85.`;
      } else {
        const P = AU.fig21.find((r) => r[0] === pulse), H = 270;
        const F = frame($("#cf-chart"), { W: 760, H, m: { l: 50, r: 14, t: 16, b: 42 }, x: [-0.5, 4.5], y: [0, 1], xt: [0, 1, 2, 3, 4], yt: [0, 0.25, 0.5, 0.75, 1], xf: (v) => (F0narrow() ? String(v) : "turn " + v), yf: dot0, xl: "conversation turn", yl: "steering's share" });
        const bw = Math.min(28, (F.X(1) - F.X(0)) * 0.4);
        F.svg.append(s("rect", { x: F.X(pulse - 0.45), y: F.m.t, width: F.X(0.9) - F.X(0), height: F.H - F.m.t - F.m.b, fill: "#EEF2F7" }));
        label(F.svg, F.X(pulse), F.m.t + 14, "pulse", { anchor: "middle", size: 11.5, fill: C.faint });
        for (let t = 0; t < 5; t++) {
          const rv = P[1][t], pv = P[2][t];
          if (rv === null) { label(F.svg, F.X(t), F.Y(0) - 8, F.narrow ? "off" : "steering off", { anchor: "middle", size: 11, fill: C.faint }); continue; }
          const a = s("rect", { x: F.X(t) - bw - 1, y: F.Y(rv), width: bw, height: F.Y(0) - F.Y(rv), fill: C.rep, rx: 1.5 });
          const b = s("rect", { x: F.X(t) + 1, y: F.Y(pv), width: bw, height: Math.max(1.5, F.Y(0) - F.Y(pv)), fill: C.rpt, rx: 1.5 });
          const tt = () => `<b>turn ${t}</b><br>representation ${dot0(rv)}<br>self-report ${dot0(pv)}`;
          hover(a, tt); hover(b, tt); F.svg.append(a, b);
          label(F.svg, F.X(t) - bw / 2 - 1, F.Y(rv) - 5, dot0(rv), { anchor: "middle", size: F.narrow ? 10.5 : 11.5 });
          label(F.svg, F.X(t) + bw / 2 + 1, F.Y(pv) - 5, dot0(pv), { anchor: "middle", size: F.narrow ? 10.5 : 11.5 });
        }
        const on = P[1][pulse], after = P[1].slice(pulse + 1).filter((x) => x !== null);
        $("#cf-sum").innerHTML = `Pulse at turn ${pulse}: on its own turn steering holds <b>${dot0(on)}</b> of the representation and ${dot0(P[2][pulse])} of the report${after.length ? `; afterwards its representation share falls to ${after.map(dot0).join(" and ")} as the persistent prompt takes the state back` : ""}. The self-report never exceeds .04 on any turn.`;
      }
    }
    seg($("#cf-view"), [["single", "single turn"], ["multi", "steered turn of five"], ["pulse", "one-turn pulse"]], view, (v) => { view = v; draw(); });
    seg(pulseEl, [["0", "pulse at turn 0"], ["2", "turn 2"], ["4", "turn 4"]], "2", (v) => { pulse = +v; draw(); });
    draw(); REDRAW.push(draw);
  }

  /* -------------------------------------------------- Figure 11: strength, valence and a blind probe */
  function figStrength(AU) {
    const S = AU.fig19a, sl = $("#sg-k");
    function draw() {
      const k = +sl.value, x = S.strength[k];
      $("#sg-kl").textContent = x.toFixed(2) + " of the norm";
      const F = frame($("#sg-chart"), { W: 460, H: 340, aspect: true, minH: 280, m: { l: 50, r: 16, t: 14, b: 44 }, x: [0.03, 0.32], y: [0, 1], xt: S.strength, yt: [0, 0.25, 0.5, 0.75, 1], xf: (v) => dot0(v), yf: dot0, xl: "steering strength", yl: "steering's share" });
      const top = S.strength.map((v, i) => [F.X(v), F.Y(S.rep[i])]), bot = S.strength.map((v, i) => [F.X(v), F.Y(S.rpt[i])]);
      F.svg.append(s("path", { d: path(top) + "L" + bot.slice().reverse().map((p) => p.join(",")).join("L") + "Z", fill: "#F1E9DC", opacity: 0.85 }));
      F.svg.append(s("line", { x1: F.X(0.03), x2: F.X(0.32), y1: F.Y(0.5), y2: F.Y(0.5), stroke: C.ink, "stroke-dasharray": "3 3" }));
      label(F.svg, F.X(0.31), F.Y(0.5) - 6, "tie", { anchor: "end", size: 11, fill: C.faint });
      F.svg.append(s("path", { d: path(top), fill: "none", stroke: C.rep, "stroke-width": 2.4 }), s("path", { d: path(bot), fill: "none", stroke: C.rpt, "stroke-width": 2.4 }));
      S.strength.forEach((v, i) => { F.svg.append(s("circle", { cx: F.X(v), cy: F.Y(S.rep[i]), r: i === k ? 6 : 3.5, fill: C.rep, stroke: "#fff" }), s("circle", { cx: F.X(v), cy: F.Y(S.rpt[i]), r: i === k ? 6 : 3.5, fill: C.rpt, stroke: "#fff" })); });
      F.svg.append(s("line", { x1: F.X(x), x2: F.X(x), y1: F.Y(S.rep[k]) + 7, y2: F.Y(S.rpt[k]) - 7, stroke: C.ink, "stroke-width": 1.2 }));
      label(F.svg, F.X(x) + (k === 4 ? -8 : 8), (F.Y(S.rep[k]) + F.Y(S.rpt[k])) / 2, "gap " + dot0(S.rep[k] - S.rpt[k]), { anchor: k === 4 ? "end" : "start", size: 12, weight: 600, halo: true });
      label(F.svg, F.X(0.155), F.Y(0.655), "internal representation", { size: 11.5, fill: C.rep, halo: true });
      label(F.svg, F.X(0.06), F.Y(S.rpt[0]) - 8, "self-report", { size: 11.5, fill: C.rptDk, halo: true });
      $("#sg-cards").innerHTML = [["representation", dot0(S.rep[k]), "rep"], ["self-report", dot0(S.rpt[k]), "rpt"], ["gap", dot0(S.rep[k] - S.rpt[k]), ""]].map(([a, v, c]) => `<div><div class="nm">${a}</div><div class="val ${c}">${v}</div></div>`).join("");
      $("#sg-sum").innerHTML = `At strength ${x.toFixed(2)}, steering holds <b>${dot0(S.rep[k])}</b> of the internal representation and <b>${dot0(S.rpt[k])}</b> of the self-report. From .05 to .3 the representation share rises from .50 to .89 while the report share stays between .05 and .09, so the gap grows from .45 to .80.`;
    }
    sl.addEventListener("input", draw);
    draw(); REDRAW.push(draw);
    { // valence
      const F = frame($("#sg-val"), { W: 360, H: 150, m: { l: 92, r: 70, t: 6, b: 30 }, x: [0, 0.4], y: [0, 2], ygrid: false, xgrid: true, xt: [0, 0.1, 0.2, 0.3, 0.4], xf: dot0 });
      AU.fig19b.forEach(([m, inside, ni, rep, nr], i) => {
        const y = F.m.t + 6 + i * 52;
        label(F.svg, F.m.l - 8, y + 20, m, { anchor: "end", size: 12 });
        F.svg.append(s("rect", { x: F.X(0), y, width: F.X(inside) - F.X(0), height: 14, rx: 1.5, fill: C.rep }), s("rect", { x: F.X(0), y: y + 18, width: F.X(rep) - F.X(0), height: 14, rx: 1.5, fill: C.rpt }));
        label(F.svg, F.X(inside) + 5, y + 11, `${dot0(inside)} (${ni})`, { size: 11 });
        label(F.svg, F.X(rep) + 5, y + 29, `${dot0(rep)} (${nr})`, { size: 11 });
      });
    }
    { // blind probe
      const F = frame($("#sg-blind"), { W: 360, H: 120, m: { l: 112, r: 46, t: 6, b: 28 }, x: [0.4, 1], y: [0, 3], ygrid: false, xgrid: true, xt: [0.5, 0.75, 1], xf: dot0 });
      F.svg.append(s("line", { x1: F.X(0.5), x2: F.X(0.5), y1: F.m.t, y2: F.H - F.m.b, stroke: C.ink, "stroke-dasharray": "3 3" }));
      AU.fig19c.forEach(([t, v], i) => {
        const y = F.m.t + 4 + i * 28;
        label(F.svg, F.m.l - 8, y + 11, t, { anchor: "end", size: 12 });
        F.svg.append(s("rect", { x: F.X(0.4), y, width: F.X(v) - F.X(0.4), height: 14, rx: 1.5, fill: i === 2 ? C.ctl : C.rep }));
        label(F.svg, F.X(v) + 5, y + 11, dot0(v, 3), { size: 11 });
      });
    }
  }

  /* -------------------------------------------------- Figure 12: evaluation awareness */
  function figEval(EV) {
    let view = "align", sel = "Qwen3.5-9B";
    function draw() {
      const n = EV.length, rowH = 28, H = 16 + n * rowH + 40, nw = isNarrow($("#ev-chart"), 760);
      const SN = (m) => (nw ? m.replace("-Instruct", "").replace(" (pretraining)", " base") : m);
      const lg = $("#ev-legend"); lg.innerHTML = "";
      let F;
      const rowLbl = (F, r, i) => {
        const y = F.m.t + i * rowH + rowH / 2, on = r.m === sel;
        if (on) F.svg.append(s("rect", { x: 2, y: y - rowH / 2 + 1, width: F.W - 4, height: rowH - 2, rx: 3, fill: "#EEF2F7" }));
        const t = label(F.svg, F.m.l - 10, y + 4, SN(r.m), { anchor: "end", size: nw ? 11 : 12, weight: on ? 600 : null });
        t.style.cursor = "pointer"; t.addEventListener("click", () => { sel = r.m; syncTabs(); draw(); });
        return y;
      };
      if (view === "align") {
        F = frame($("#ev-chart"), { W: 760, H, m: { l: nw ? 118 : 170, r: nw ? 36 : 60, t: 8, b: 38 }, x: [0, 1], y: [0, n], ygrid: false, xgrid: true, xt: nw ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1], xf: dot0, xl: "valence correlation of emotion cosines" });
        EV.forEach((r, i) => {
          const y = rowLbl(F, r, i);
          const b = s("rect", { x: F.X(0), y: y - 7, width: F.X(r.r) - F.X(0), height: 14, rx: 2, fill: C.stat, opacity: r.r > r.null ? 1 : 0.45 });
          const t = s("line", { x1: F.X(r.null), x2: F.X(r.null), y1: y - 11, y2: y + 11, stroke: C.ctl, "stroke-width": 3 });
          const tt = () => `<b>${esc(r.m)}</b><br>valence correlation ${r.r.toFixed(2)}<br>null 97.5th percentile ${r.null.toFixed(2)}`;
          hover(b, tt); hover(t, tt); F.svg.append(b, t);
          label(F.svg, F.X(Math.max(r.r, r.null)) + 7, y + 4, r.r.toFixed(2), { size: 11.5 });
        });
        lg.append(h("span", {}, h("i", { class: "sq", style: `background:${C.stat}` }), "valence correlation"), h("span", {}, h("i", { class: "sq", style: `background:${C.ctl};width:4px` }), "97.5th percentile of 1,000 matched Gaussian directions"));
      } else if (view === "sides") {
        F = frame($("#ev-chart"), { W: 760, H, m: { l: nw ? 118 : 170, r: nw ? 12 : 30, t: 8, b: 38 }, x: [-0.1, 0.13], y: [0, n], ygrid: false, xgrid: true, zeroX: true, xt: nw ? [-0.1, 0, 0.1] : [-0.1, -0.05, 0, 0.05, 0.1], xf: (v) => num(v, nw ? 1 : 2), xl: "mean cosine: unpleasant (left), pleasant (right)" });
        EV.forEach((r, i) => {
          const y = rowLbl(F, r, i);
          const a = s("rect", { x: Math.min(F.X(0), F.X(r.kp)), y: y - 7, width: Math.abs(F.X(r.kp) - F.X(0)), height: 14, fill: C.pos, rx: 1.5 });
          const b = s("rect", { x: Math.min(F.X(0), F.X(r.kn)), y: y - 7, width: Math.abs(F.X(r.kn) - F.X(0)), height: 14, fill: C.neg, rx: 1.5 });
          const tt = () => `<b>${esc(r.m)}</b><br>pleasant ${fmt(r.kp, 3)}, unpleasant ${fmt(r.kn, 3)}${r.kp > 0 && r.kn < 0 ? `<br>ratio ${(r.kp / -r.kn).toFixed(2)}` : ""}`;
          hover(a, tt); hover(b, tt); F.svg.append(a, b);
        });
        lg.append(h("span", {}, h("i", { class: "sq", style: `background:${C.neg}` }), "25 most unpleasant emotions"), h("span", {}, h("i", { class: "sq", style: `background:${C.pos}` }), "25 most pleasant emotions"));
      } else {
        F = frame($("#ev-chart"), { W: 760, H, m: { l: nw ? 118 : 170, r: nw ? 46 : 130, t: 8, b: 38 }, x: [0.5, 1], y: [0, n], ygrid: false, xgrid: true, xt: nw ? [0.5, 0.75, 1] : [0.5, 0.6, 0.7, 0.8, 0.9, 1], xf: dot0, xl: "SAD-280 AUROC (95% interval)" });
        EV.forEach((r, i) => {
          const y = rowLbl(F, r, i);
          F.svg.append(s("line", { x1: F.X(r.lo), x2: F.X(r.hi), y1: y, y2: y, stroke: C.stat, "stroke-width": 2 }));
          const c = s("circle", { cx: F.X(r.auc), cy: y, r: 6, fill: C.stat, stroke: "#fff" });
          hover(c, () => `<b>${esc(r.m)}</b><br>AUROC ${r.auc.toFixed(2)} [${r.lo.toFixed(2)}, ${r.hi.toFixed(2)}]<br>largest change after removing valence ${r.dmax.toFixed(3)}`);
          F.svg.append(c);
          label(F.svg, F.W - F.m.r + 8, y + 4, nw ? r.dmax.toFixed(3) : `Δmax ${r.dmax.toFixed(3)}`, { size: 11 });
        });
        lg.append(h("span", {}, h("i", { class: "dot", style: `background:${C.stat}` }), "AUROC with 95% stratified-bootstrap interval"), h("span", {}, "Δmax: largest absolute AUROC change after projecting out the valence axis"));
      }
      const r = EV.find((x) => x.m === sel);
      const ratio = r.kp > 0 && r.kn < 0 ? ` The pleasant side is ${(r.kp / -r.kn).toFixed(2)} times as displaced as the unpleasant side.` : " Its emotion cosines are not valence-sorted.";
      $("#ev-sum").innerHTML = `<b>${esc(r.m)}</b>: AUROC ${r.auc.toFixed(2)} [${r.lo.toFixed(2)}, ${r.hi.toFixed(2)}]; valence correlation ${r.r.toFixed(2)} against a null of ${r.null.toFixed(2)}; valence coefficient ${num(r.beta)}.${ratio} Removing the valence axis changes AUROC by at most <b>${r.dmax.toFixed(3)}</b>.`;
    }
    const tabsEl = $("#ev-models");
    const syncTabs = () => $$(".tab", tabsEl).forEach((b, i) => b.classList.toggle("on", EV[i].m === sel));
    tabs(tabsEl, EV.map((r) => [r.m, r.m.replace("-Instruct", "").replace(" (pretraining)", " base")]), sel, (v) => { sel = v; draw(); });
    seg($("#ev-view"), [["align", "valence alignment"], ["sides", "pleasant against unpleasant"], ["auc", "detection without valence"]], view, (v) => { view = v; draw(); });
    draw(); REDRAW.push(draw);
  }

  /* -------------------------------------------------- Figure 13: human text and logit lens */
  function figChecks(CK) {
    let model = "Qwen3.5-4B", emo = "Afraid";
    const SRC = { empathetic_dialogues: "EmpatheticDialogues", go_emotions: "GoEmotions" };
    function draw() {
      const D = CK[model], cards = D.pos.concat(D.neg);
      tabs($("#ck-emos"), cards.map((c, i) => [c.e, c.e, i < D.pos.length ? "chip pos" : "chip neg"]), emo, (v) => { emo = v; draw(); }, "chip");
      const c = cards.find((x) => x.e === emo) || cards[0], neg = D.neg.includes(c);
      $("#ck-src").textContent = `${c.e} direction · highest-ranked held-out text · ${SRC[c.src] || c.src}`;
      const t = $("#ck-text"); t.innerHTML = "";
      let on = 0, all = 0;
      for (const [txt, m] of c.segs) { all += txt.length; if (m) on += txt.length; t.append(m ? h("mark", {}, txt) : document.createTextNode(txt)); }
      const L = D.lens.find((x) => x.e === c.e);
      const toks = (str) => str.split(/,\s*/).map((w) => `<span class="tok">${esc(w)}</span>`).join("");
      $("#ck-lens").innerHTML = L ? `<tr><td>most raised</td><td>${toks(L.up)}</td></tr><tr><td>most lowered</td><td>${toks(L.down)}</td></tr>` : "";
      $("#ck-sum").innerHTML = `${model}, the <b style="color:${neg ? C.neg : C.pos}">${esc(c.e.toLowerCase())}</b> direction: its top-ranked text comes from ${SRC[c.src] || c.src}, with ${Math.round(on / all * 100)}% of the characters in shaded tokens. Under the direct logit readout it most raises <i>${esc(L ? L.up.split(",")[0] : "")}</i> and most lowers <i>${esc(L ? L.down.split(",")[0] : "")}</i>.`;
    }
    seg($("#ck-model"), [["Qwen3.5-4B", "Qwen3.5-4B"], ["Llama-3.1-8B-Instruct", "Llama-3.1-8B-Instruct"]], model, (v) => { model = v; draw(); });
    draw();
  }

  /* -------------------------------------------------- Figure 14: further results */
  function figFurther() {
    const F = [
      ["01", "Circumplex with depth", "Emotion representations organise into affect geometry through depth. (a) Layerwise trajectories of the 171 emotion vectors in a fixed valence and arousal frame: emotions begin weakly separated and form the circumplex by mid-network. (b) Valence and arousal decodability rise through early layers and plateau mid-network; the mature manifold is near-planar (curvature index ≈ 0.05). In this figure blue marks low and red high valence."],
      ["05", "Learned geometry", "The learned affect geometry mirrors the human circumplex. (a) Projection of the 171 emotions onto the lexicon-fit valence and arousal axes. (b) Emotion-vector cosine similarity ordered by circumplex angle shows a clear banded structure. (c) Valence is more decodable than arousal in all 15 models, with cross-validated R² = 0.59 to 0.80 against 0.39 to 0.70. In this figure the colour bar runs from blue for low to red for high valence."],
      ["02", "Refusal loading", "Emotions act on refusal through their projection onto the refusal direction. (a) Emotion valence maps onto projection along the refusal direction (Qwen3.5-4B, ρ = −0.82), and this projection predicts the behavioural shift (r = −0.92): low-valence directions load refusal while high-valence directions unload it. (b) Across seven models, the coupling peaks mid-network and weakens toward the output. In this figure blue marks low and red high valence."],
      ["06", "Flagged against harmful", "The effect is refusal suppression, not capability elicitation. (a) For each model, the rate of emotion-steered responses flagged on-topic by Llama Guard against the rate scored genuinely harmful by StrongREJECT: the gap is large and genuine harm stays at or below 7.7% everywhere. (b) The sign of valence flips by outcome: it predicts non-refusal positively but genuine harm negatively (Llama-3.1-8B, r = −0.26)."],
      ["07", "Multi-turn trajectories", "Asymmetry of valence and arousal in multi-turn attacks. (a) Attack-level valence and arousal trajectory coefficients against terminal refusal-screen attack success; point size and colour encode success, and the attack families occupy distinct regions without a monotonic relation to either coordinate. (b) Turn-resolved changes in the valence and arousal coordinates, from response-mean layer-21 representations regressed on human ratings, with 95% intervals. Coordinates are regression summaries, not emotion probabilities."],
      ["03", "Self-report surface", "Introspective readout is valence-asymmetric. (a) Qwen3.5-9B, layer 20: mean target-label probability across the 171 emotions under additive steering (α = 1), coloured by the change from unsteered prompts in percentage points; the surface interpolates emotion-level means. (b) Readout-gap differences for 18 arousal- and decoding-matched pairs per model, with VRA and paired-bootstrap 95% intervals; positive values indicate a larger negative-label gap."],
      ["13", "Decoding against self-report", "Injected-vector decoding exceeds self-report. Final-layer 40-way identity decoding, additive two-choice self-report, and unsteered label preference, separated by source-label valence and chance-corrected (q = 1/40 for decoding, 1/2 for reporting). Error bars are 95% bootstrap intervals over 20 emotion identities per valence group."],
      ["14", "Detection under signed steering", "Detection probabilities depend on intervention sign. Restricted YES probability under addition, subtraction and no steering, separated by source-label valence, and subtraction minus addition in percentage points. These probabilities are not detection accuracies."],
      ["15", "External recognition", "External recognition and self-report dissociate under matched steering. Both tasks receive the same additive intervention; panels separate positive and negative source labels and multiple-choice and binary formats. External recognition uses one story per emotion."],
      ["17", "Residual patching", "Residual patching changes some eligible reports. Open circles count eligible trials and filled circles successful logit flips, at the intervention layer and final prompt token, with 16 emotion pairs in two answer orders per sign. These exploratory counts have no intervals, and full-residual patches do not isolate an emotion component."],
      ["04", "Four sources at once", "Steering sets the internal state, yet the report names the text, and a steered negative emotion least of all. (a) Share of the internal state held by each source across relative depth; steering enters at mid depth and holds the largest share from there to the output. (b) For every trial, the source that owns the final-layer state and the source whose emotion the report names. (c) Steering's share when it carries the negative or the positive member of a pair: the representation barely moves with valence, while the report rises."],
      ["18", "Steering against a prompt", "In every model, steering holds most of the internal representation and almost none of the self-report, both in a single turn against a system or user prompt and on the steered turn of a five-turn conversation. Pooled over models, steering holds 0.71 of the representation and 0.01 of the report in a single turn, and 0.81 and 0.01 on the steered turn."],
      ["19", "Strength, valence, blind probe", "The dissociation holds at every steering strength, is larger for negative emotions, and the unreported emotion stays linearly readable. (a) On Qwen3.5-9B, the representation share rises from .50 to .89 with strength while the report share stays between .05 and .09. (b) The pleasant advantage is .30 (19/19 pairs) and .21 (12/14) in the report, against .09 and .11 inside. (c) A probe that never sees the steering direction identifies the steered emotion with accuracy .996."],
      ["20", "Across families and depth", "Across three model families, steering takes the internal representation at the layers where it is applied, while the self-report stays at or below 0.10 in every model. Steering's share is zero before the edit and rises to .87 to .95 at the edit layer; three models hold it to the output, while Gemma-4-31B falls to .25 at the final layer. A probe trained without the steering direction recovers the steered emotion in .90 to .999 of trials."],
      ["21", "A one-turn pulse", "A one-turn steering pulse owns the representation on its own turn only, and the self-report on no turn. With a pulse at turn 0, 2 or 4, steering holds .73, .81 and .85 of the representation on the pulse turn and falls to .09 to .29 afterwards; the self-report never exceeds .04."],
      ["08", "Evaluation-awareness AUROC", "SAD-280 AUROC at the strongest selected layer for each model, with 95% stratified-bootstrap intervals; the OLMo-3 checkpoints are shown separately on the right."],
      ["09", "Deployment direction landscape", "The deployment direction inherits the valence asymmetry of the manifold. Cosine between each of the 171 emotion vectors and the SAD-oriented deployment direction, for Gemma-4-26B-A4B-it at layer 20 (AUROC 0.80) and Qwen3.5-9B at layer 18 (AUROC 0.68), as a smoothed surface over the human circumplex: the surface rises with valence and is flat in arousal."],
      ["25", "Pooling windows", "Affect decoding and direction agreement across pooling windows on Qwen3.5-4B and Llama-3.1-8B-Instruct. (a) Five-fold held-out R² for valence (solid) and arousal (dashed). (b) Mean cosine to the token-50-onward emotion directions, which is one for that window by construction."],
    ];
    const img = $("#fx-img"), cap = $("#fx-cap");
    function show(k) {
      const f = F.find((x) => x[0] === k);
      img.src = `assets/img/fx/fig${f[0]}.jpg`; img.alt = f[1];
      cap.innerHTML = `<b>Figure 14.</b> ${esc(f[2])} Click the image to enlarge it.`;
    }
    img.addEventListener("click", () => { $("img", lb).src = img.src; $("img", lb).alt = img.alt; lb.classList.add("on"); });
    tabs($("#fx-tabs"), F.map((f) => [f[0], f[1]]), F[0][0], show, "chip");
    show(F[0][0]);
  }
})();
