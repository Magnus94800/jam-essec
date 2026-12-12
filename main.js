(async () => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  // Construit les éléments sans innerHTML : le contenu viendra d'un espace admin.
  const el = (tag, props = {}, ...kids) => {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...kids);
    return n;
  };

  /* ---------- Formes ---------- */
  let seed = 11; // aléatoire fixe : mêmes découpes à chaque visite
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  $$(".jag").forEach((s) => {
    const pts = [];
    let x = 0, up = true;
    while (x < 100) {
      const h = up ? rnd() * 0.35 : 0.55 + rnd() * 0.45;
      pts.push(`${x.toFixed(1)}% calc(var(--tooth) * ${h.toFixed(2)})`);
      x += 3 + rnd() * 7;
      up = !up;
    }
    pts.push("100% calc(var(--tooth) * .5)", "100% 100%", "0 100%");
    s.style.clipPath = `polygon(${pts.join(",")})`;
  });

  const rays = [];
  for (let i = 0; i < 24; i++) {
    const a = ((i + rnd() * 0.5) / 24) * Math.PI * 2;
    const r = i % 2 ? 22 + rnd() * 10 : 58 + rnd() * 45;
    rays.push(`${(50 + Math.cos(a) * r).toFixed(1)},${(60 + Math.sin(a) * r).toFixed(1)}`);
  }
  $(".shard").innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points="${rays.join(" ")}" style="fill:var(--yellow)"/></svg>`;

  /* ---------- Contenu ---------- */
  let c;
  try {
    const res = await fetch("content.json");
    if (!res.ok) throw new Error(res.status);
    c = await res.json();
  } catch (e) {
    console.error("content.json illisible", e);
    return;
  }

  $$("[data-content]").forEach((img) => {
    const d = c[img.dataset.content];
    if (!d) return img.remove();
    img.alt = d.alt || "";
    img.src = d.image;
  });

  const photo = (d, cls = "") => el("img", { className: `photo ${cls}`, loading: "lazy", alt: d.alt || "", src: d.image });
  const fill = {
    affiches: (d) => {
      const li = el("li", { className: "drape" },
        el("button", { type: "button" },
          el("span", { className: "hang" },
            el("span", { className: "cloth" }, el("img", { src: d.image, alt: `Affiche : ${d.titre}` }))),
          el("span", { className: "legend" }, el("b", { textContent: d.titre }), el("span", { textContent: d.date }))));
      return li;
    },
    concerts: (d) => el("li", {}, el("b", { textContent: d.titre }), el("span", { textContent: d.detail })),
    ambiances: (d) => el("article", {}, el("span", { className: "frame" }, photo(d)), el("h3", { textContent: d.titre }), el("p", { textContent: d.texte })),
    scene: (d) => {
      const b = el("button", { type: "button", textContent: d.titre });
      b._d = d;
      return el("li", {}, b);
    },
    photos: (d) => photo(d, ["large", "grand"].includes(d.format) ? d.format : ""),
  };
  $$("[data-list]").forEach((box) => box.append(...(c[box.dataset.list] || []).map(fill[box.dataset.list])));

  /* ---------- Sur scène ---------- */
  const tv = $("#tv-img");
  const buttons = $$(".stage-list button");
  const show = (b) => {
    buttons.forEach((o) => o.setAttribute("aria-pressed", o === b));
    tv.src = b._d.image;
    tv.alt = b._d.alt || "";
  };
  buttons.forEach((b) => {
    b.addEventListener("click", () => show(b));
    b.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && show(b));
  });
  if (buttons[0]) show(buttons[0]);

  /* ---------- Affiches ---------- */
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const motion = typeof gsap !== "undefined" && !calm;
  const drapes = $$(".drape");
  const zoom = $(".zoom");
  const open = (d) => drapes.forEach((o) => o.classList.toggle("on", o === d));
  const sway = (d) => motion && gsap.fromTo($("button", d), { rotation: 0 }, { keyframes: { rotation: [0, -2.2, 1.5, -0.8, 0.3, 0] }, duration: 1.3, ease: "sine.inOut", overwrite: true });

  drapes.forEach((d) => {
    d.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { open(d); sway(d); } });
    d.addEventListener("focusin", () => open(d));
    $("button", d).addEventListener("click", () => {
      const src = $("img", d);
      Object.assign($("img", zoom), { src: src.src, alt: src.alt });
      zoom.showModal();
    });
  });
  $(".zoom-close").addEventListener("click", () => zoom.close());
  zoom.addEventListener("click", (e) => e.target === zoom && zoom.close());

  // une affiche reste toujours ouverte, la plus récente au départ
  if (drapes[0]) open(drapes[0]);

  /* Sans souris : la couleur arrive quand l'image passe au centre de l'écran */
  if (matchMedia("(hover: none)").matches) {
    const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle("on", e.isIntersecting)), { rootMargin: "-25% 0px -25% 0px", threshold: 0.2 });
    $$(".photo").forEach((p) => io.observe(p));
    const row = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle("on", e.isIntersecting)), { root: $(".drapes"), threshold: 0.8 });
    drapes.forEach((d) => row.observe(d));
  }

  if (!motion) return;
  gsap.registerPlugin(ScrollTrigger);

  drapes.forEach((d, i) =>
    gsap.fromTo(d, { "--p": 0.06 }, {
      "--p": 1, ease: "none",
      scrollTrigger: { trigger: ".drapes", start: `top ${92 - i * 5}%`, end: `top ${42 - i * 5}%`, scrub: 0.5 },
    })
  );

  gsap.from(".logo", { yPercent: 30, scaleY: 0.3, transformOrigin: "bottom", duration: 0.8, ease: "back.out(1.5)" });
  gsap.from(".hero-cut", { y: 260, duration: 0.9, ease: "back.out(1.2)", delay: 0.15 });
  gsap.from(".concerts-cut", { x: 160, ease: "none", scrollTrigger: { trigger: ".concerts-cut", start: "top bottom", end: "center center", scrub: 0.5 } });

  // les images arrivent après coup : on recale les repères de défilement
  const ro = new ResizeObserver(() => { clearTimeout(ro.t); ro.t = setTimeout(() => ScrollTrigger.refresh(), 150); });
  ro.observe($("main"));
})();
