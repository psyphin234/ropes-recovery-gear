/*
 * diagrams.js: the page's pictures, built from calc.js results.
 *   scene       side view of the snatch: the stuck vehicle, the strap with a safety lanyard at each end, the
 *               recovery vehicle. Built once, updated in place (the strap stretches, snaps).
 *   gauge       dial of the force in the strap, with marks for what it must stay under
 *   lineChart   a chart with a playhead and tooltip (force over time, peak force by speed)
 *   shackleView a bow shackle with the pull swinging off in-line
 *   standOff    top view, to scale: the two vehicles, the strap, and where to stand
 *   vee         top view of two legs sharing a pull: a tree protector or a bridle
 * Text stays in text colours; series colours only mark identity (--series-* in style.css).
 * Ground and strap colours in the scene are illustration, not data.
 */
(function (root) {
  "use strict";

  const U = root.ROPES_UI;
  const { el } = U;
  const NS = "http://www.w3.org/2000/svg";

  function svg(tag, attrs, ...children) {
    const node = document.createElementNS(NS, tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (v !== null && v !== undefined && v !== false) node.setAttribute(k, v);
    });
    children.flat(Infinity).forEach((c) => {
      if (c === null || c === undefined || c === false) return;
      node.appendChild(typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c);
    });
    return node;
  }

  // One tooltip element shared by every chart on the page.
  let tip = null;
  function showTip(lines, clientX, clientY) {
    if (!tip) {
      tip = el("div", { class: "viz-tip", role: "presentation", hidden: true });
      document.body.appendChild(tip);
    }
    tip.replaceChildren(...lines.map((l, i) => el(i === 0 ? "strong" : "span", null, l)));
    tip.hidden = false;
    const w = tip.offsetWidth;
    const h = tip.offsetHeight;
    const x = Math.min(window.innerWidth - w - 8, Math.max(8, clientX + 14));
    const y = clientY - h - 12 < 8 ? clientY + 16 : clientY - h - 12;
    tip.style.left = x + window.scrollX + "px";
    tip.style.top = y + window.scrollY + "px";
  }
  function hideTip() {
    if (tip) tip.hidden = true;
  }

  const grad = (id, attrs, stops) => svg("linearGradient", Object.assign({ id }, attrs),
    stops.map((st) => svg("stop", { offset: st[0], "stop-color": st[1], "stop-opacity": st[2] === undefined ? null : st[2] })));
  const radial = (id, attrs, stops) => svg("radialGradient", Object.assign({ id }, attrs),
    stops.map((st) => svg("stop", { offset: st[0], "stop-color": st[1], "stop-opacity": st[2] === undefined ? null : st[2] })));
  // the same "random" numbers every time, so a picture never changes between draws
  const seeded = (seed) => () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  // A 4x4 seen from the side, facing right (the winching page's drawing, with paint, lights and tread).
  // Body from x 186 to 458, wheels at 250 and 396 (r 32), standing on y 290.
  // o: { paint (gradient id), beam (headlights on) }. Returns { el, wheels: [{ node, cx }] }.
  function vehicle(cls, o) {
    const wheels = [];
    const wheel = (cx) => {
      const spin = svg("g", { class: "sc-spin" },
        svg("circle", { cx, cy: 258, r: 32, class: "sc-tyre" }),
        svg("circle", { cx, cy: 258, r: 29.5, class: "sc-tread" }),
        svg("circle", { cx, cy: 258, r: 19, class: "sc-rim", fill: "url(#sc-rim)" }),
        [0, 60, 120, 180, 240, 300].map((a) => svg("line", { x1: cx + 6 * Math.cos((a * Math.PI) / 180), y1: 258 + 6 * Math.sin((a * Math.PI) / 180), x2: cx + 17 * Math.cos((a * Math.PI) / 180), y2: 258 + 17 * Math.sin((a * Math.PI) / 180), class: "sc-spoke" })),
        svg("circle", { cx, cy: 258, r: 5, class: "sc-hub" }));
      wheels.push({ node: spin, cx });
      return spin;
    };
    const arch = (cx) => svg("path", { class: "sc-arch", d: `M ${cx - 39} 256 A 39 39 0 0 1 ${cx + 39} 256 Z` });
    const node = svg("g", { class: cls },
      o.beam ? svg("path", { class: "sc-beam", fill: "url(#sc-beam)", d: "M456 203 L700 150 L700 290 L456 215 Z" }) : null,
      svg("path", { class: "sc-body", fill: `url(#${o.paint})`, d: "M186 252 L186 206 Q186 196 196 195 L292 192 L320 151 Q325 145 333 145 L400 145 Q408 145 412 151 L434 190 L450 194 Q458 196 458 206 L458 252 Q458 256 454 256 L186 256 Z" }),
      svg("path", { class: "sc-shine", d: "M194 201 L292 198 L322 154 Q326 150 333 150 L398 150" }),
      svg("path", { class: "sc-glass", fill: "url(#sc-glass)", d: "M302 190 L326 156 Q329 152 335 152 L362 152 L362 190 Z" }),
      svg("path", { class: "sc-glass", fill: "url(#sc-glass)", d: "M370 152 L398 152 Q404 152 407 157 L428 190 L370 190 Z" }),
      svg("path", { class: "sc-glint", d: "M318 184 L336 158 M378 184 L392 158" }),
      svg("path", { class: "sc-seam", d: "M366 192 L366 250 M298 196 L298 250" }),
      svg("rect", { x: 372, y: 204, width: 15, height: 4, rx: 2, class: "sc-handle" }),
      svg("rect", { x: 304, y: 204, width: 15, height: 4, rx: 2, class: "sc-handle" }),
      svg("rect", { x: 196, y: 246, width: 252, height: 8, rx: 2, class: "sc-sill" }),
      svg("rect", { x: 334, y: 138, width: 66, height: 5, rx: 2, class: "sc-rack" }),
      svg("path", { class: "sc-rack-leg", d: "M342 143 L342 147 M392 143 L392 147" }),
      svg("rect", { x: 448, y: 200, width: 10, height: 13, rx: 3, class: "sc-head" + (o.beam ? " is-on" : "") }),
      svg("rect", { x: 186, y: 201, width: 6, height: 15, rx: 2, class: "sc-tail" }),
      svg("rect", { x: 456, y: 230, width: 14, height: 22, rx: 3, class: "sc-bar" }),
      svg("rect", { x: 174, y: 230, width: 14, height: 22, rx: 3, class: "sc-bar" }),
      arch(250), arch(396),
      wheel(250),
      wheel(396));
    return { el: node, wheels };
  }

  // ------------------------------------------------------------ the scene (side view)
  /*
   * viewBox 800 x 380, ground at y 290. Both vehicles are the drawing above at
   * 0.75 scale. The stuck one sits on the left, sunk into the sand; the recovery
   * vehicle is on the right and moves (dx, in SVG units) as the snatch plays.
   * The strap is drawn to scale along its own length: its stretch shows true.
   * Daytime sky, dust and the strap's glow are illustration, not data.
   */
  function scene() {
    const VW = 800;
    const VH = 380;
    const GY = 290;
    const K = 0.75;
    const SINK = 26;
    const stuckTx = 40 - 186 * K;
    const stuckTy = GY - GY * K + SINK;
    const recTx = 540 - 186 * K;
    const recTy = GY - GY * K;
    // strap ends: the stuck vehicle's front recovery point, the recovery vehicle's rear one
    const A = { x: 470 * K + stuckTx + 2, y: 242 * K + stuckTy };
    const B0 = { x: 174 * K + recTx, y: 242 * K + recTy };
    const STRAP_PX = B0.x - A.x;
    const MID = (A.x + B0.x) / 2;
    const WHEEL_R = 32 * K;
    const PIVOT = { x: 396 * K + recTx, y: GY }; // the recovery vehicle squats about its front wheel

    const defs = svg("defs", null,
      grad("sc-sky", { x1: 0, y1: 0, x2: 0, y2: 1 }, [[0, "#3f8fd6"], [0.55, "#7fbbe8"], [1, "#d6eaf4"]]),
      radial("sc-horizon", { cx: 0.5, cy: 1, r: 0.75 }, [[0, "#fff4dc", 0.55], [1, "#fff4dc", 0]]),
      radial("sc-sun", { cx: 0.5, cy: 0.5, r: 0.5 }, [[0, "#fff8e0", 0.85], [0.35, "#fff1c4", 0.35], [1, "#fff1c4", 0]]),
      grad("sc-hill-far", { x1: 0, y1: 0, x2: 0, y2: 1 }, [[0, "#e2c596"], [1, "#d2ad78"]]),
      grad("sc-hill-near", { x1: 0, y1: 0, x2: 0, y2: 1 }, [[0, "#d4a76a"], [1, "#bf9157"]]),
      grad("sc-sandfill", { x1: 0, y1: 0, x2: 0, y2: 1 }, [[0, "#c79c5f"], [0.3, "#b48a52"], [1, "#7a5a30"]]),
      svg("pattern", { id: "sc-sand", width: 48, height: 48, patternUnits: "userSpaceOnUse" },
        [10, 26, 42].map((y) => svg("path", { d: `M0 ${y} q12 -5 24 0 t24 0`, fill: "none", stroke: "#8d6a3a", "stroke-width": 1.4, "stroke-opacity": 0.55 }))),
      grad("sc-paint-a", { x1: 0, y1: 0, x2: 0, y2: 1 }, [[0, "#4a6fb5"], [0.55, "#2f4d8a"], [1, "#1d3262"]]),
      grad("sc-paint-b", { x1: 0, y1: 0, x2: 0, y2: 1 }, [[0, "#5b82c8"], [0.55, "#3a5c9e"], [1, "#233e73"]]),
      grad("sc-glass", { x1: 0, y1: 0, x2: 1, y2: 1 }, [[0, "#a9d3f2"], [1, "#3d6596"]]),
      radial("sc-rim", { cx: 0.4, cy: 0.35, r: 0.7 }, [[0, "#7f93bd"], [1, "#2c3960"]]),
      grad("sc-beam", { x1: 0, y1: 0, x2: 1, y2: 0 }, [[0, "#ffe9a8", 0.34], [1, "#ffe9a8", 0]]),
      grad("sc-metal", { x1: 0, y1: 0, x2: 0, y2: 1 }, [[0, "#f4f8ff"], [1, "#8b9cc2"]]),
      svg("filter", { id: "sc-blur", x: "-20%", y: "-300%", width: "140%", height: "700%" }, svg("feGaussianBlur", { stdDeviation: 5 })),
      svg("filter", { id: "sc-soft", x: "-50%", y: "-50%", width: "200%", height: "200%" }, svg("feGaussianBlur", { stdDeviation: 3 })));

    // a few soft clouds: overlapping puffs on a flat base
    const cloud = (x, y, s) => svg("g", { class: "sc-cloud", transform: `translate(${x} ${y}) scale(${s})` },
      svg("ellipse", { cx: 0, cy: 0, rx: 46, ry: 11 }),
      svg("ellipse", { cx: -16, cy: -8, rx: 20, ry: 13 }),
      svg("ellipse", { cx: 10, cy: -13, rx: 22, ry: 16 }),
      svg("ellipse", { cx: 30, cy: -5, rx: 15, ry: 10 }));
    const backdrop = svg("g", null,
      svg("rect", { width: VW, height: VH, fill: "url(#sc-sky)" }),
      svg("circle", { cx: 545, cy: 52, r: 70, fill: "url(#sc-sun)" }),
      svg("circle", { cx: 545, cy: 52, r: 17, class: "sc-sun" }),
      cloud(110, 62, 1), cloud(330, 34, 0.75), cloud(720, 92, 1.15), cloud(470, 128, 0.6),
      svg("rect", { y: 90, width: VW, height: 200, fill: "url(#sc-horizon)" }),
      svg("path", { d: "M0 250 Q120 200 230 232 T470 214 T800 226 L800 380 L0 380 Z", fill: "url(#sc-hill-far)" }),
      svg("path", { d: "M0 250 Q120 200 230 232 T470 214 T800 226", class: "sc-ridge" }),
      svg("path", { d: "M0 300 Q160 262 330 286 T800 276 L800 380 L0 380 Z", fill: "url(#sc-hill-near)" }));

    const stuckV = vehicle("sc-stuck", { paint: "sc-paint-a" });
    stuckV.el.setAttribute("transform", `translate(${stuckTx} ${stuckTy}) scale(${K})`);
    const mound = (cx, rx) => svg("ellipse", { cx, cy: GY + 1, rx, ry: 9, class: "sc-mound" });
    const ground = svg("g", null,
      svg("rect", { x: 0, y: GY, width: VW, height: VH - GY, fill: "url(#sc-sandfill)" }),
      svg("rect", { x: 0, y: GY, width: VW, height: VH - GY, fill: "url(#sc-sand)" }),
      svg("ellipse", { cx: 322 * K + stuckTx, cy: GY + 3, rx: 118, ry: 7, class: "sc-shadow" }),
      mound(250 * K + stuckTx - 22, 26), mound(396 * K + stuckTx + 22, 26), mound(250 * K + stuckTx + 20, 16), mound(396 * K + stuckTx - 20, 16),
      svg("line", { x1: 0, y1: GY, x2: VW, y2: GY, class: "sc-edge" }));
    const recV = vehicle("sc-rec", { paint: "sc-paint-b" });
    recV.el.setAttribute("transform", `translate(${recTx} ${recTy}) scale(${K})`);
    const recShadow = svg("ellipse", { cx: 322 * K + recTx, cy: GY + 3, rx: 112, ry: 6, class: "sc-shadow" });
    const rec = svg("g", { class: "sc-recg" }, recV.el);
    const DUST = 14;
    const dustRnd = seeded(23);
    const dust = [];
    const dustG = svg("g", { class: "sc-dustg" });
    for (let i = 0; i < DUST; i++) {
      const c = svg("circle", { class: "sc-dust", r: 3 });
      dust.push({ c, k: dustRnd(), j: dustRnd() });
      dustG.appendChild(c);
    }

    // the strap: a glow that follows the load, the strap itself, and its weave on top
    const rope = () => {
      const glow = svg("path", { class: "sc-strap-glow", filter: "url(#sc-blur)", d: "" });
      const under = svg("path", { class: "sc-strap-under", d: "" });
      const base = svg("path", { class: "sc-strap", d: "" });
      const weave = svg("path", { class: "sc-weave", d: "" });
      return { nodes: [glow, under, base, weave], glow, weave, set(d) { [glow, under, base, weave].forEach((n) => n.setAttribute("d", d)); } };
    };
    const strap = rope();
    const strapB = rope();
    const WEAVE = { strap: [5, 3.2], kinetic: [1.7, 3.1], static: [1, 0] };
    // safety lanyards: from each vehicle's bar to the strap a little way out from the shackle
    const lanA = svg("path", { class: "sc-lanyard", d: "" });
    const lanB = svg("path", { class: "sc-lanyard", d: "" });
    const lanAu = svg("path", { class: "sc-lanyard-under", d: "" });
    const lanBu = svg("path", { class: "sc-lanyard-under", d: "" });
    const qpt = (p0, c, p1, t) => ({ x: (1 - t) * (1 - t) * p0.x + 2 * (1 - t) * t * c.x + t * t * p1.x, y: (1 - t) * (1 - t) * p0.y + 2 * (1 - t) * t * c.y + t * t * p1.y });
    const lanyard = (anchor, on) => `M ${anchor.x} ${anchor.y} Q ${(anchor.x + on.x) / 2} ${Math.max(anchor.y, on.y) + 12} ${on.x} ${on.y}`;
    // a bow shackle: its pin through the recovery point, its bow holding the strap's eye
    const shackle = () => svg("g", { class: "sc-shackle" },
      svg("path", { class: "sc-shackle-under", d: "M -5 -5.5 L 1 -5.5 A 5.5 5.5 0 0 1 1 5.5 L -5 5.5" }),
      svg("path", { class: "sc-shackle-bow", stroke: "url(#sc-metal)", d: "M -5 -5.5 L 1 -5.5 A 5.5 5.5 0 0 1 1 5.5 L -5 5.5" }),
      svg("line", { class: "sc-shackle-pin", x1: -5, y1: -8.5, x2: -5, y2: 8.5 }));
    const shA = shackle();
    shA.setAttribute("transform", `translate(${A.x} ${A.y})`);
    const shB = shackle();
    const burst = svg("g", { class: "sc-burst" }, [0, 36, 72, 108, 144, 180, 216, 252, 288, 324].map((a) => svg("line", { "data-a": a })));
    const speedTag = svg("text", { class: "sc-tag", x: 0, y: 0, "text-anchor": "middle" }, "");
    const gearTag = svg("text", { class: "sc-gear", x: MID, y: GY + 34, "text-anchor": "middle" }, "");
    const forceTag = svg("text", { class: "sc-force", x: MID, y: GY + 58, "text-anchor": "middle" }, "");
    const snap = svg("text", { class: "sc-snap", x: MID, y: 258, "text-anchor": "middle" }, "");

    // wide, unseen copies of the thin parts, so they are easy to point at
    let tips = {};
    const hit = (key, node) => {
      const show = (e) => { if (tips[key]) showTip(tips[key], e.clientX, e.clientY); };
      node.addEventListener("pointerenter", show);
      node.addEventListener("pointermove", show);
      node.addEventListener("pointerleave", hideTip);
      return node;
    };
    const hitStrap = hit("strap", svg("path", { class: "sc-hit", d: "" }));
    const hitLanA = hit("lanyard", svg("path", { class: "sc-hit", d: "" }));
    const hitLanB = hit("lanyard", svg("path", { class: "sc-hit", d: "" }));
    const hitShA = hit("shackleStuck", svg("circle", { class: "sc-hit sc-hit--dot", cx: A.x, cy: A.y, r: 12 }));
    const hitShB = hit("shackleRec", svg("circle", { class: "sc-hit sc-hit--dot", r: 12 }));

    const node = svg("svg", { class: "scene-svg", viewBox: `0 0 ${VW} ${VH}`, role: "img", "aria-label": "Side view of the snatch: the stuck vehicle, the strap with a safety lanyard at each end, and the recovery vehicle" },
      defs, backdrop, stuckV.el, ground, recShadow, dustG, rec, strap.nodes, strapB.nodes, lanAu, lanBu, lanA, lanB, shA, shB, burst, speedTag, gearTag, forceTag, snap,
      hitStrap, hitLanA, hitLanB, hitShA, hitShB);

    const pct = (x, y) => ({ left: (x / VW) * 100, top: (y / VH) * 100 });

    /*
     * s: { gear, dx (px the recovery vehicle has moved past "just tight";
     *      negative = slack), broken (0..1 progress of the recoil, or null),
     *      tension (0..1, the force as a share of the breaking strength),
     *      dust (0..1, how hard the recovery vehicle is driving), phase (playback 0..1),
     *      speedText, gearText, forceText, status, tips: { strap, lanyard, shackleStuck, shackleRec } }
     */
    function update(s) {
      const gearId = s.gear || "strap";
      node.setAttribute("class", "scene-svg sc--" + gearId + (s.status ? " sc--" + s.status : ""));
      tips = s.tips || {};
      const dx = s.dx || 0;
      const isBroken = s.broken !== null && s.broken !== undefined;
      const tension = isBroken ? 0 : Math.max(0, Math.min(1, s.tension || 0));
      const squat = tension * 0.9; // degrees
      rec.setAttribute("transform", `translate(${dx} 0) rotate(${-squat} ${PIVOT.x} ${PIVOT.y})`);
      recShadow.setAttribute("cx", 322 * K + recTx + dx);
      const spin = ((dx / WHEEL_R) * 180) / Math.PI;
      recV.wheels.forEach((w) => w.node.setAttribute("transform", `rotate(${spin.toFixed(1)} ${w.cx} 258)`));
      const B = { x: B0.x + dx, y: B0.y + (PIVOT.x - B0.x) * Math.sin((squat * Math.PI) / 180) };
      shB.setAttribute("transform", `translate(${B.x} ${B.y}) scale(-1 1)`);
      hitShB.setAttribute("cx", B.x);
      hitShB.setAttribute("cy", B.y);
      speedTag.setAttribute("x", 322 * K + recTx + dx);
      speedTag.setAttribute("y", GY + 34);
      speedTag.textContent = s.speedText || "";
      gearTag.textContent = s.gearText || "";
      forceTag.textContent = s.forceText || "";

      // dust off the driving wheels: each puff drifts back and up, then fades
      const d = Math.max(0, Math.min(1, s.dust || 0));
      dustG.style.display = d > 0.02 ? "" : "none";
      if (d > 0.02) {
        dust.forEach((p, i) => {
          const life = ((s.phase || 0) * 9 + i / DUST) % 1;
          const wx = (i % 2 ? 396 : 250) * K + recTx + dx - WHEEL_R * 0.6;
          p.c.setAttribute("cx", (wx - life * (26 + 44 * p.k)).toFixed(1));
          p.c.setAttribute("cy", (GY - 3 - life * (8 + 26 * p.j)).toFixed(1));
          p.c.setAttribute("r", (2 + life * 8).toFixed(1));
          p.c.style.opacity = (d * (1 - life) * 0.5).toFixed(2);
        });
      }

      // the glow follows the load: amber, turning red as it nears the breaking strength
      [strap, strapB].forEach((r) => {
        r.glow.style.stroke = `hsl(${Math.round(44 - 44 * tension)} 100% 60%)`;
        r.glow.style.opacity = (Math.min(0.9, tension * 1.1)).toFixed(2);
        // the weave draws out as the strap stretches
        const w = WEAVE[gearId] || WEAVE.strap;
        const k = 1 + Math.max(0, dx) / STRAP_PX;
        r.weave.style.strokeDasharray = `${(w[0] * k).toFixed(2)} ${(w[1] * k).toFixed(2)}`;
      });

      // where each lanyard holds the strap: a set distance out from each end
      const f0 = Math.min(0.3, 30 / STRAP_PX);
      let onA;
      let onB;
      if (isBroken) {
        // snapped in the middle: each half flies back toward its own vehicle, held by its lanyard
        const f = Math.min(1, s.broken);
        const m = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
        const reach = 1 - 0.85 * f;
        const lift = Math.sin(f * Math.PI) * 34;
        const endA = { x: A.x + (m.x - A.x) * reach, y: A.y - lift };
        const endB = { x: B.x - (B.x - m.x) * reach, y: B.y - lift };
        const cA = { x: (A.x + endA.x) / 2, y: A.y - lift * 1.4 };
        const cB = { x: (B.x + endB.x) / 2, y: B.y - lift * 1.4 };
        strap.set(`M ${A.x} ${A.y} Q ${cA.x} ${cA.y} ${endA.x} ${endA.y}`);
        strapB.set(`M ${B.x} ${B.y} Q ${cB.x} ${cB.y} ${endB.x} ${endB.y}`);
        hitStrap.setAttribute("d", "");
        onA = qpt(A, cA, endA, Math.min(0.9, f0 * 2));
        onB = qpt(B, cB, endB, Math.min(0.9, f0 * 2));
        snap.textContent = "SNAP";
        burst.style.opacity = (1 - f).toFixed(2);
        burst.setAttribute("transform", `translate(${m.x} ${m.y})`);
        Array.prototype.forEach.call(burst.childNodes, (ln) => {
          const a = (+ln.getAttribute("data-a") * Math.PI) / 180;
          const r0 = 5 + f * 16;
          const r1 = 12 + f * 40;
          ln.setAttribute("x1", r0 * Math.cos(a));
          ln.setAttribute("y1", r0 * Math.sin(a));
          ln.setAttribute("x2", r1 * Math.cos(a));
          ln.setAttribute("y2", r1 * Math.sin(a));
        });
      } else {
        strapB.set("");
        snap.textContent = "";
        burst.style.opacity = 0;
        let dPath;
        if (dx < 0) {
          // slack: the strap sags between the two ends
          const sag = Math.min(46, Math.sqrt(-dx * STRAP_PX) * 0.9);
          const c = { x: (A.x + B.x) / 2, y: Math.min(GY - 4, (A.y + B.y) / 2 + sag * 2) };
          dPath = `M ${A.x} ${A.y} Q ${c.x} ${c.y} ${B.x} ${B.y}`;
          onA = qpt(A, c, B, f0);
          onB = qpt(A, c, B, 1 - f0);
        } else {
          dPath = `M ${A.x} ${A.y} L ${B.x} ${B.y}`;
          onA = { x: A.x + (B.x - A.x) * f0, y: A.y + (B.y - A.y) * f0 };
          onB = { x: B.x - (B.x - A.x) * f0, y: B.y - (B.y - A.y) * f0 };
        }
        strap.set(dPath);
        hitStrap.setAttribute("d", dPath);
      }
      const dA = lanyard({ x: A.x - 10, y: A.y - 12 }, onA);
      const dB = lanyard({ x: B.x + 10, y: B.y - 12 }, onB);
      [lanA, lanAu, hitLanA].forEach((n) => n.setAttribute("d", dA));
      [lanB, lanBu, hitLanB].forEach((n) => n.setAttribute("d", dB));
      return {
        stuckField: pct(300 * K + stuckTx + 28, 96),
        recField: pct(310 * K + recTx + 30, 96),
        strapField: pct(MID, 176),
      };
    }

    return { el: node, update, strapPx: STRAP_PX };
  }

  // ------------------------------------------------------------ force dial
  function gauge() {
    const cx = 110;
    const cy = 112;
    const R = 92;
    const pt = (f, r) => {
      const a = Math.PI - f * Math.PI;
      return `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy - r * Math.sin(a)).toFixed(2)}`;
    };
    const arc = (f0, f1, r) => `M ${pt(f0, r)} A ${r} ${r} 0 0 1 ${pt(f1, r)}`;
    const defs = svg("defs", null,
      svg("linearGradient", { id: "ga-grad", gradientUnits: "userSpaceOnUse", x1: cx - R, y1: 0, x2: cx + R, y2: 0 },
        svg("stop", { offset: 0, "stop-color": "#ffb45e" }), svg("stop", { offset: 0.55, "stop-color": "#e8662c" }), svg("stop", { offset: 1, "stop-color": "#ff4d6d" })),
      svg("filter", { id: "ga-glow", x: "-30%", y: "-30%", width: "160%", height: "160%" }, svg("feGaussianBlur", { stdDeviation: 4 })));
    const track = svg("path", { d: arc(0, 1, R), class: "ga-track" });
    const danger = svg("path", { d: "", class: "ga-danger" });
    const glow = svg("path", { d: arc(0, 0.001, R), class: "ga-fill ga-fill--glow", stroke: "url(#ga-grad)", filter: "url(#ga-glow)" });
    const fill = svg("path", { d: arc(0, 0.001, R), class: "ga-fill", stroke: "url(#ga-grad)" });
    const ticks = svg("g", { class: "ga-ticks" });
    const marks = svg("g", { class: "ga-marks" });
    const peak = svg("path", { class: "ga-peak", d: `M ${cx - 5} ${cy - R - 14} L ${cx + 5} ${cy - R - 14} L ${cx} ${cy - R - 6} Z` });
    const needle = svg("g", { class: "ga-needle" }, svg("path", { d: `M ${cx - 3.6} ${cy} L ${cx - 0.7} ${cy - R + 13} L ${cx + 0.7} ${cy - R + 13} L ${cx + 3.6} ${cy} Z` }));
    const hub = svg("g", { class: "ga-hub" }, svg("circle", { cx, cy, r: 8.5 }), svg("circle", { cx, cy, r: 3, class: "ga-hub-dot" }));
    const node = svg("svg", { class: "gauge-svg", viewBox: "0 0 220 124", role: "img", "aria-label": "Dial of the force in the strap" }, defs, track, danger, glow, fill, ticks, marks, peak, needle, hub);
    let max = 10000;
    const at = (kg) => Math.max(0, Math.min(1, kg / max));
    return {
      el: node,
      // limits: [{ kg, cls }] marks on the rim; peakKg: the peak mark
      setScale(topKg, limits, peakKg) {
        const stepT = topKg > 16000 ? 4 : topKg > 8000 ? 2 : 1;
        max = Math.max(stepT * 1000 * 3, Math.ceil((topKg * 1.08) / (stepT * 1000)) * stepT * 1000);
        const kids = [];
        for (let v = 0; v <= max + 1; v += stepT * 500) {
          const major = v % (stepT * 1000) === 0;
          const f = v / max;
          const a = Math.PI - f * Math.PI;
          const r0 = major ? R - 7 : R - 7;
          const r1 = major ? R + 5 : R - 2;
          kids.push(svg("line", { class: major ? null : "ga-minor", x1: cx + r0 * Math.cos(a), y1: cy - r0 * Math.sin(a), x2: cx + r1 * Math.cos(a), y2: cy - r1 * Math.sin(a) }));
          if (major) kids.push(svg("text", { x: cx + (R - 22) * Math.cos(a), y: cy - (R - 22) * Math.sin(a) + 4, "text-anchor": "middle" }, String(v / 1000)));
        }
        kids.push(svg("text", { x: cx, y: cy - 30, "text-anchor": "middle", class: "ga-unit" }, "tonnes"));
        ticks.replaceChildren(...kids);
        const shown = limits.filter((l) => l.kg > 0);
        marks.replaceChildren(...shown.map((l) => {
          const a = Math.PI - at(l.kg) * Math.PI;
          return svg("line", { class: "ga-mark " + l.cls, x1: cx + (R - 10) * Math.cos(a), y1: cy - (R - 10) * Math.sin(a), x2: cx + (R + 11) * Math.cos(a), y2: cy - (R + 11) * Math.sin(a) });
        }));
        // past the first limit: the rim turns red
        const first = shown.length ? at(Math.min(...shown.map((l) => l.kg))) : 1;
        danger.setAttribute("d", first < 0.995 ? arc(first, 1, R + 10) : "");
        peak.style.transform = `rotate(${at(peakKg) * 180 - 90}deg)`;
      },
      set(kg) {
        const f = at(kg);
        needle.style.transform = `rotate(${f * 180 - 90}deg)`;
        const d = arc(0, Math.max(f, 0.001), R);
        fill.setAttribute("d", d);
        glow.setAttribute("d", d);
        glow.style.opacity = (0.25 + f * 0.6).toFixed(2);
        // at rest the round end of an empty arc would show as a dot
        fill.style.display = glow.style.display = f < 0.004 ? "none" : "";
      },
    };
  }

  // ------------------------------------------------------------ line chart with a playhead
  /*
   * o: { width, height, points: [{ x, ...keys }], series: [{ key, cls, label, short }],
   *      yUnit, yFormat(v), xLabel, xFormat(v), labelEnds, tip(p) -> [lines], aria,
   *      area (key of the series to shade under), peak: { key, label(p) } (marks that series' highest point),
   *      onScrub(x) (press or drag on the chart) }
   */
  let chartCount = 0;
  function lineChart(o) {
    const W = Math.max(280, Math.min(760, Math.round(o.width || 600)));
    const narrow = W < 460;
    const H = o.height || 210;
    const pad = { l: 46, r: o.labelEnds ? (narrow ? 74 : 112) : 14, t: 20, b: o.xLabel ? 38 : 22 };
    const pts = o.points;
    const xMin = pts[0].x;
    const xMax = pts[pts.length - 1].x || 1;
    const yMaxRaw = Math.max(...pts.map((p) => Math.max(...o.series.map((s) => p[s.key] || 0))), 1);
    const step = niceStep(yMaxRaw / 3);
    const yMax = Math.ceil((yMaxRaw * 1.08) / step) * step;
    const X = (x) => pad.l + ((x - xMin) / (xMax - xMin || 1)) * (W - pad.l - pad.r);
    const Y = (y) => H - pad.b - (Math.min(y, yMax) / yMax) * (H - pad.t - pad.b);
    const yFmt = o.yFormat || ((v) => U.n(v, 1));
    const xFmt = o.xFormat || ((v, st) => U.n(v, st < 1 ? (st < 0.1 ? 0.01 : 0.1) : 1));
    const uid = "ch" + ++chartCount;

    const g = svg("g", null);
    g.appendChild(svg("rect", { class: "ch-plot", x: pad.l, y: pad.t, width: W - pad.l - pad.r, height: H - pad.t - pad.b, rx: 4 }));
    for (let v = 0; v <= yMax + 1e-9; v += step) {
      g.appendChild(svg("line", { class: "ch-grid" + (v === 0 ? " ch-grid--base" : ""), x1: pad.l, x2: W - pad.r, y1: Y(v), y2: Y(v) }));
      g.appendChild(svg("text", { class: "ch-tick", x: pad.l - 8, y: Y(v) + 4, "text-anchor": "end" }, yFmt(v)));
    }
    g.appendChild(svg("text", { class: "ch-unit", x: 4, y: 11, "text-anchor": "start" }, o.yUnit));
    const xStep = niceStep((xMax - xMin) / (narrow ? 3 : 5));
    for (let v = Math.ceil(xMin / xStep) * xStep; v <= xMax + 1e-9; v += xStep) g.appendChild(svg("text", { class: "ch-tick", x: X(v), y: H - pad.b + 16, "text-anchor": "middle" }, xFmt(v, xStep)));
    if (o.xLabel) g.appendChild(svg("text", { class: "ch-axis", x: (pad.l + W - pad.r) / 2, y: H - 4, "text-anchor": "middle" }, o.xLabel));

    const lineOf = (s) => pts.map((p, i) => `${i ? "L" : "M"} ${X(p.x).toFixed(1)} ${Y(p[s.key]).toFixed(1)}`).join(" ");
    const areaSeries = o.area && o.series.find((s) => s.key === o.area);
    if (areaSeries) {
      g.appendChild(svg("defs", null, svg("linearGradient", { id: uid + "-area", x1: 0, y1: 0, x2: 0, y2: 1 },
        svg("stop", { offset: 0, class: "ch-area-stop " + areaSeries.cls, "stop-opacity": 0.36 }),
        svg("stop", { offset: 1, class: "ch-area-stop " + areaSeries.cls, "stop-opacity": 0 }))));
      g.appendChild(svg("path", { class: "ch-area", fill: `url(#${uid}-area)`, d: `${lineOf(areaSeries)} L ${X(xMax).toFixed(1)} ${Y(0)} L ${X(xMin).toFixed(1)} ${Y(0)} Z` }));
    }
    o.series.forEach((s) => {
      const d = lineOf(s);
      if (!s.flat) g.appendChild(svg("path", { class: "ch-line ch-line--glow " + s.cls, d }));
      g.appendChild(svg("path", { class: "ch-line " + s.cls, d }));
    });
    if (o.peak) {
      const top = pts.reduce((a, b) => (b[o.peak.key] > a[o.peak.key] ? b : a));
      const px = X(top.x);
      const py = Y(top[o.peak.key]);
      const right = px > W - pad.r - 50;
      g.appendChild(svg("circle", { class: "ch-peak", cx: px, cy: py, r: 6 }));
      g.appendChild(svg("text", { class: "ch-peak-label", x: right ? px - 10 : px, y: Math.max(pad.t + 10, py - 12), "text-anchor": right ? "end" : "middle" }, o.peak.label(top)));
    }
    if (o.labelEnds) {
      // end labels, pushed apart so they never overlap
      const last = pts[pts.length - 1];
      const items = o.series.map((s) => ({ s, y: Y(last[s.key]) + 4 })).sort((a, b) => a.y - b.y);
      for (let i = 1; i < items.length; i++) items[i].y = Math.max(items[i].y, items[i - 1].y + 14);
      const over = items.length ? items[items.length - 1].y - (H - pad.b + 4) : 0;
      if (over > 0) items.forEach((it) => { it.y -= over; });
      items.forEach((it) => g.appendChild(svg("text", { class: "ch-label", x: W - pad.r + 8, y: it.y }, narrow ? it.s.short : it.s.label)));
    }

    const moving = o.series.filter((s) => !s.flat);
    // where the pointer is: a crosshair with a ring on each line
    const hover = svg("g", { class: "ch-hover", style: "display:none" },
      svg("line", { class: "ch-cross", y1: pad.t, y2: H - pad.b }),
      moving.map((s) => svg("circle", { class: "ch-ring " + s.cls, r: 6 })));
    const head = svg("line", { class: "ch-playhead", x1: X(xMin), x2: X(xMin), y1: pad.t, y2: H - pad.b });
    const dots = moving.map((s) => ({ s, c: svg("circle", { class: "ch-dot " + s.cls, r: 4.5, cx: X(xMin), cy: Y(pts[0][s.key]) }) }));
    g.append(hover, head, ...dots.map((d) => d.c));
    const hit = svg("rect", { class: "ch-hit" + (o.onScrub ? " is-scrub" : ""), x: pad.l, y: pad.t, width: W - pad.l - pad.r, height: H - pad.t - pad.b, fill: "transparent" });
    g.appendChild(hit);
    const node = svg("svg", { class: "chart-svg", viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img", "aria-label": o.aria }, g);
    const xAt = (e) => {
      const box = node.getBoundingClientRect();
      const sx = ((e.clientX - box.left) / box.width) * W;
      return xMin + Math.max(0, Math.min(1, (sx - pad.l) / (W - pad.l - pad.r))) * (xMax - xMin);
    };
    let down = false;
    const point = (e) => {
      const x = xAt(e);
      const p = pts.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a));
      hover.style.display = "";
      hover.firstChild.setAttribute("x1", X(p.x));
      hover.firstChild.setAttribute("x2", X(p.x));
      moving.forEach((s, i) => {
        hover.childNodes[i + 1].setAttribute("cx", X(p.x));
        hover.childNodes[i + 1].setAttribute("cy", Y(p[s.key]));
      });
      showTip(o.tip(p), e.clientX, e.clientY);
      if (down && o.onScrub) o.onScrub(x);
    };
    const leave = () => {
      down = false;
      hover.style.display = "none";
      hideTip();
    };
    hit.addEventListener("pointerdown", (e) => {
      down = true;
      if (o.onScrub && hit.setPointerCapture) hit.setPointerCapture(e.pointerId);
      point(e);
    });
    hit.addEventListener("pointermove", point);
    hit.addEventListener("pointerup", (e) => {
      down = false;
      if (e.pointerType !== "mouse") leave();
    });
    hit.addEventListener("pointercancel", leave);
    hit.addEventListener("pointerleave", () => { if (!down) leave(); });

    function valueAt(key, x) {
      let i = 0;
      while (i < pts.length - 1 && pts[i + 1].x <= x) i++;
      const a = pts[i];
      const b = pts[Math.min(i + 1, pts.length - 1)];
      const t = b.x === a.x ? 0 : (x - a.x) / (b.x - a.x);
      return a[key] + t * (b[key] - a[key]);
    }
    return {
      el: node,
      setPlayhead(x) {
        const xx = Math.max(xMin, Math.min(xMax, x));
        const px = X(xx);
        head.setAttribute("x1", px);
        head.setAttribute("x2", px);
        dots.forEach((d) => {
          d.c.setAttribute("cx", px);
          d.c.setAttribute("cy", Y(valueAt(d.s.key, xx)));
        });
      },
    };
  }

  function niceStep(raw) {
    const p = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1e-9))));
    const f = raw / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
  }

  // ------------------------------------------------------------ a bow shackle, pulled off in-line
  // onChange(deg): called while the arrow is dragged round (0 = in-line, 90 = side on)
  function shackleView(onChange) {
    const pull = svg("g", { class: "sv-pull" },
      svg("line", { x1: 50, y1: 46, x2: 50, y2: 84, class: "sv-line" }),
      svg("path", { d: "M 43.5 80 L 50 93 L 56.5 80 Z", class: "sv-head" }),
      onChange ? svg("circle", { cx: 50, cy: 98, r: 4.5, class: "sv-grip" }) : null);
    const bow = "M 30 16 L 30 30 Q 30 62 50 62 Q 70 62 70 30 L 70 16";
    const node = svg("svg", { class: "shackle-svg" + (onChange ? " is-drag" : ""), viewBox: "-6 0 112 106", "aria-hidden": "true" },
      svg("defs", null,
        svg("linearGradient", { id: "sv-metal", gradientUnits: "userSpaceOnUse", x1: 24, y1: 0, x2: 76, y2: 0 },
          svg("stop", { offset: 0, "stop-color": "#7f93bd" }), svg("stop", { offset: 0.45, "stop-color": "#f4f8ff" }), svg("stop", { offset: 1, "stop-color": "#7f93bd" })),
        svg("linearGradient", { id: "sv-pin", x1: 0, y1: 0, x2: 0, y2: 1 },
          svg("stop", { offset: 0, "stop-color": "#dfe8fa" }), svg("stop", { offset: 1, "stop-color": "#6f82ad" }))),
      svg("path", { class: "sv-sweep", d: "M 50 50 L 50 96 A 46 46 0 0 1 4 50 Z" }),
      svg("line", { x1: 50, y1: 50, x2: 50, y2: 96, class: "sv-inline" }),
      svg("path", { d: bow, class: "sv-bow-under" }),
      svg("path", { d: bow, class: "sv-bow", stroke: "url(#sv-metal)" }),
      svg("rect", { x: 20, y: 10, width: 60, height: 9, rx: 3, class: "sv-pin", fill: "url(#sv-pin)" }),
      svg("rect", { x: 80, y: 8, width: 9, height: 13, rx: 2, class: "sv-pin", fill: "url(#sv-pin)" }),
      svg("path", { class: "sv-thread", d: "M 23 11 L 23 18 M 26 11 L 26 18" }),
      svg("path", { class: "sv-arc", d: "" }),
      pull);
    const arc = node.querySelector(".sv-arc");
    if (onChange) {
      let down = false;
      const turn = (e) => {
        const box = node.getBoundingClientRect();
        const x = -6 + ((e.clientX - box.left) / box.width) * 112 - 50;
        const y = ((e.clientY - box.top) / box.height) * 106 - 50;
        onChange(Math.max(0, Math.min(90, Math.round((Math.atan2(-x, y) * 180) / Math.PI))));
      };
      node.addEventListener("pointerdown", (e) => {
        down = true;
        node.classList.add("is-dragging");
        node.setPointerCapture(e.pointerId);
        turn(e);
        e.preventDefault();
      });
      node.addEventListener("pointermove", (e) => { if (down) turn(e); });
      const up = () => {
        down = false;
        node.classList.remove("is-dragging");
      };
      node.addEventListener("pointerup", up);
      node.addEventListener("pointercancel", up);
    }
    return {
      el: node,
      set(deg) {
        pull.style.transform = `rotate(${deg}deg)`;
        const a = (deg * Math.PI) / 180;
        const r = 30;
        arc.setAttribute("d", deg > 0.5 ? `M 50 ${50 + r} A ${r} ${r} 0 0 0 ${50 - r * Math.sin(a)} ${50 + r * Math.cos(a)}` : "");
      },
    };
  }

  // ------------------------------------------------------------ where to stand, top view to scale
  /*
   * o: { width, lengthM (the strap, stretched), keepM (stand-off distance) }
   * Vehicles drawn 5 m x 1.9 m (illustration); strap and stand-off to scale.
   */
  function standOff(o) {
    const VL = 5;
    const VWm = 1.9;
    const runM = VL * 2 + o.lengthM;
    const totalM = runM + 2 * o.keepM;
    const W = Math.max(280, Math.min(420, Math.round(o.width || 360)));
    const sc = (W - 16) / totalM;
    const H = Math.round((VWm + 2 * o.keepM) * sc + 16);
    const x0 = 8 + o.keepM * sc;
    const yMid = H / 2;
    const vh = VWm * sc;
    const vl = VL * sc;
    // a vehicle from above: body, cab glass, bonnet line; nose points right
    const veh = (x) => svg("g", null,
      svg("rect", { x, y: yMid - vh / 2, width: vl, height: vh, rx: Math.min(4, vh / 3), class: "so-veh" }),
      svg("rect", { x: x + vl * 0.34, y: yMid - vh / 2 + vh * 0.14, width: vl * 0.36, height: vh * 0.72, rx: Math.min(2, vh / 5), class: "so-cab" }),
      svg("line", { x1: x + vl * 0.78, y1: yMid - vh / 2 + 1, x2: x + vl * 0.78, y2: yMid + vh / 2 - 1, class: "so-seam" }));
    const sx = x0 + vl;
    const ex = sx + o.lengthM * sc;
    const r = o.keepM * sc;
    const zoneBox = { x: 8, y: yMid - vh / 2 - r, width: runM * sc + 2 * r, height: vh + 2 * r, rx: r };
    const dimY = yMid - vh / 2 - r;
    const dimX = x0 + vl / 2;
    return svg("svg", { class: "so-svg", viewBox: `0 0 ${W} ${H + 18}`, width: W, height: H + 18, role: "img", "aria-label": `Top view to scale: stand at least ${U.n(o.keepM, 0.1)} metres from the vehicles and the strap` },
      svg("defs", null,
        svg("pattern", { id: "so-hatch", width: 9, height: 9, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" },
          svg("line", { x1: 0, y1: 0, x2: 0, y2: 9, class: "so-hatch" }))),
      svg("rect", Object.assign({ class: "so-zone-fill" }, zoneBox)),
      svg("rect", Object.assign({ fill: "url(#so-hatch)" }, zoneBox)),
      svg("rect", Object.assign({ class: "so-zone" }, zoneBox)),
      veh(x0), veh(ex),
      svg("line", { x1: sx, y1: yMid, x2: ex, y2: yMid, class: "so-strap-under" }),
      svg("line", { x1: sx, y1: yMid, x2: ex, y2: yMid, class: "so-strap" }),
      svg("path", { d: `M ${sx} ${yMid - 3} q ${Math.max(6, 1.2 * sc)} -9 ${Math.max(10, 2 * sc)} -3`, class: "so-lanyard" }),
      svg("path", { d: `M ${ex} ${yMid - 3} q ${-Math.max(6, 1.2 * sc)} -9 ${-Math.max(10, 2 * sc)} -3`, class: "so-lanyard" }),
      svg("circle", { cx: sx, cy: yMid, r: 2.6, class: "so-shackle" }),
      svg("circle", { cx: ex, cy: yMid, r: 2.6, class: "so-shackle" }),
      svg("path", { class: "so-dim", d: `M ${dimX} ${dimY + 2} L ${dimX} ${yMid - vh / 2 - 2} M ${dimX - 4} ${dimY + 7} L ${dimX} ${dimY + 2} L ${dimX + 4} ${dimY + 7} M ${dimX - 4} ${yMid - vh / 2 - 7} L ${dimX} ${yMid - vh / 2 - 2} L ${dimX + 4} ${yMid - vh / 2 - 7}` }),
      svg("text", { x: dimX + 8, y: (dimY + yMid - vh / 2) / 2 + 4, class: "so-text" }, `${U.n(o.keepM, 0.1)} m`),
      svg("text", { x: W / 2, y: H + 12, "text-anchor": "middle", class: "so-text so-text--muted" }, "Everyone outside the dashed line"));
  }

  // ------------------------------------------------------------ two legs sharing a pull, top view
  /*
   * o: { kind: "tree" | "bridle", deg (angle between the legs), over (past 120°), grips (the legs can be dragged) }
   * The legs meet at a shackle on the right; the pull goes off to the right.
   */
  const VEE = { W: 300, H: 170, J: { x: 196, y: 85 } };
  function vee(o) {
    const { W, H, J } = VEE;
    const half = ((Math.max(0, Math.min(o.deg, 170)) / 2) * Math.PI) / 180;
    const kids = [];
    let pA;
    let pB;
    if (o.kind === "tree") {
      // the legs leave the trunk on tangents that meet at the shackle; the
      // protector wraps round the back of the trunk between them
      const d0 = 150;
      const tr = Math.max(8, Math.min(50, d0 * Math.sin(half)));
      const d = Math.min(d0, tr / Math.max(Math.sin(half), 1e-6));
      const T = { x: J.x - d, y: J.y };
      const phi = Math.acos(Math.min(1, tr / d));
      pA = { x: T.x + tr * Math.cos(phi), y: T.y - tr * Math.sin(phi) };
      pB = { x: T.x + tr * Math.cos(phi), y: T.y + tr * Math.sin(phi) };
      kids.push(svg("circle", { cx: T.x, cy: T.y, r: tr, class: "vv-tree" }));
      [0.72, 0.46, 0.22].forEach((f) => kids.push(svg("circle", { cx: T.x - tr * 0.06, cy: T.y + tr * 0.04, r: tr * f, class: "vv-ring" })));
      const wrap = `M ${pA.x} ${pA.y} A ${tr} ${tr} 0 1 0 ${pB.x} ${pB.y}`;
      kids.push(svg("path", { d: wrap, class: "vv-strap-under vv-strap--wrap" }));
      kids.push(svg("path", { d: wrap, class: "vv-strap vv-strap--wrap" }));
    } else {
      const leg = Math.min(128, 66 / Math.max(Math.sin(half), 1e-6));
      pA = { x: J.x - leg * Math.cos(half), y: J.y - leg * Math.sin(half) };
      pB = { x: J.x - leg * Math.cos(half), y: J.y + leg * Math.sin(half) };
      const top = Math.min(pA.y, J.y - 30) - 14;
      const vhh = Math.max(pB.y, J.y + 30) + 14 - top;
      kids.push(svg("rect", { x: pA.x - 46, y: top, width: 40, height: vhh, rx: 8, class: "vv-veh" }));
      kids.push(svg("rect", { x: pA.x - 40, y: top + 6, width: 14, height: vhh - 12, rx: 4, class: "vv-glass" }));
      kids.push(svg("rect", { x: pA.x - 8, y: pA.y - 6, width: 10, height: 12, rx: 2, class: "vv-point" }));
      kids.push(svg("rect", { x: pB.x - 8, y: pB.y - 6, width: 10, height: 12, rx: 2, class: "vv-point" }));
    }
    const legCls = "vv-strap" + (o.over ? " is-over" : "");
    [pA, pB].forEach((p) => kids.push(svg("line", { x1: p.x, y1: p.y, x2: J.x, y2: J.y, class: "vv-strap-under" })));
    [pA, pB].forEach((p) => kids.push(svg("line", { x1: p.x, y1: p.y, x2: J.x, y2: J.y, class: legCls })));
    [pA, pB].forEach((p) => kids.push(svg("line", { x1: p.x, y1: p.y, x2: J.x, y2: J.y, class: "vv-stitch" })));
    kids.push(svg("line", { x1: J.x, y1: J.y, x2: W - 6, y2: J.y, class: "vv-pull" }));
    kids.push(svg("path", { d: `M ${W - 14} ${J.y - 6} L ${W - 4} ${J.y} L ${W - 14} ${J.y + 6} Z`, class: "vv-head" }));
    // the angle between the legs
    const legLen = Math.hypot(J.x - pA.x, J.y - pA.y);
    const r = Math.min(34, legLen * 0.55);
    if (o.deg > 1) {
      const a0 = `${J.x - r * Math.cos(half)} ${J.y - r * Math.sin(half)}`;
      const a1 = `${J.x - r * Math.cos(half)} ${J.y + r * Math.sin(half)}`;
      kids.push(svg("path", { d: `M ${J.x} ${J.y} L ${a0} A ${r} ${r} 0 0 0 ${a1} Z`, class: "vv-wedge" + (o.over ? " is-over" : "") }));
      kids.push(svg("path", { d: `M ${a0} A ${r} ${r} 0 0 0 ${a1}`, class: "vv-arc" + (o.over ? " is-over" : "") }));
    }
    kids.push(svg("circle", { cx: J.x, cy: J.y, r: 6, class: "vv-shackle" }));
    if (o.grips) {
      // blue: these can be dragged
      const gf = o.kind === "tree" ? 0.5 : 0.42;
      [pA, pB].forEach((p) => kids.push(svg("circle", { cx: J.x + (p.x - J.x) * gf, cy: J.y + (p.y - J.y) * gf, r: 5.5, class: "vv-grip" })));
    }
    kids.push(svg("text", { x: J.x + 12, y: J.y + 26, "text-anchor": "start", class: "vv-angle" + (o.over ? " is-over" : "") }, `${Math.round(o.deg)}°`));
    kids.push(svg("text", { x: W - 6, y: J.y - 10, "text-anchor": "end", class: "vv-text" }, o.kind === "tree" ? "to the winch" : "to the strap"));
    return svg("svg", { class: "vv-svg" + (o.grips ? " is-drag" : ""), viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `${o.kind === "tree" ? "Tree protector" : "Bridle"} seen from above, its two legs ${Math.round(o.deg)}° apart` }, kids);
  }

  /*
   * Lets the legs of the vee inside `box` be dragged with a mouse or pen (on a phone the
   * slider under it does the job, so a finger on the picture still scrolls the page).
   * The picture is redrawn on every change, so the listeners live on the box.
   * onChange(deg): the angle between the legs under the pointer.
   */
  function veeDrag(box, onChange) {
    let down = false;
    const turn = (e) => {
      const pic = box.querySelector(".vv-svg");
      if (!pic) return;
      const b = pic.getBoundingClientRect();
      const x = ((e.clientX - b.left) / b.width) * VEE.W;
      const y = ((e.clientY - b.top) / b.height) * VEE.H;
      const half = Math.atan2(Math.abs(y - VEE.J.y), Math.max(1, VEE.J.x - x));
      onChange((half * 2 * 180) / Math.PI);
    };
    box.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "touch") return;
      down = true;
      box.setPointerCapture(e.pointerId);
      turn(e);
      e.preventDefault();
    });
    box.addEventListener("pointermove", (e) => { if (down) turn(e); });
    const up = () => { down = false; };
    box.addEventListener("pointerup", up);
    box.addEventListener("pointercancel", up);
  }

  root.ROPES_DIAGRAMS = { scene, gauge, lineChart, shackleView, standOff, vee, veeDrag };
})(window);
