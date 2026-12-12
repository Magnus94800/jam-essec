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
    lieux: (d) => {
      const plate = el("div", { className: `plate ${d.fond === "noir" ? "noir" : ""}` },
        d.logo ? el("img", { src: d.logo, alt: d.titre }) : el("span", { className: "places-name", textContent: d.titre }));
      if (d.detail) plate.append(el("span", { textContent: d.detail }));
      const li = el("li", { className: `place ${d.image ? ["large", "haut"].includes(d.format) ? d.format : "" : "logo-only"}` });
      if (d.image) li.append(el("img", { src: d.image, alt: "", loading: "lazy" }));
      li.append(plate);
      return li;
    },
    scene: (d) => {
      const b = el("button", { type: "button", textContent: d.titre });
      b._d = d;
      return el("li", {}, b);
    },
    photos: (d) => photo(d, ["large", "grand"].includes(d.format) ? d.format : ""),
  };
  $$("[data-list]").forEach((box) => box.append(...(c[box.dataset.list] || []).map(fill[box.dataset.list])));

  $$("[data-text]").forEach((n) => (n.textContent = c[n.dataset.text] || ""));

  /* ---------- On s'adapte : curseur d'ambiance ---------- */
  const moods = c.ambiances || [];
  const fader = $("#fader");
  if (moods.length) {
    fader.max = (moods.length - 1) * 100;
    const pics = moods.map((m) => el("img", { src: m.image, alt: m.alt || "", loading: "lazy" }));
    $("#adapt-photos").append(...pics);
    const marks = moods.map((m, i) => {
      const b = el("button", { type: "button", textContent: m.titre });
      b.addEventListener("click", () => { fader.value = i * 100; mood(); });
      return b;
    });
    $("#fader-marks").append(...marks);
    const mood = () => {
      const i = Math.round(fader.value / 100);
      $(".fader").style.setProperty("--v", fader.value / fader.max);
      if (mood.i === i) return;
      mood.i = i;
      // les photos s'empilent de gauche à droite, comme des volets
      pics.forEach((p, n) => { p.classList.toggle("on", n <= i); p.setAttribute("aria-hidden", n !== i); });
      marks.forEach((b, n) => b.setAttribute("aria-pressed", n === i));
      fader.setAttribute("aria-valuetext", moods[i].titre);
      $(".adapt-copy h3").textContent = moods[i].accroche;
      $(".adapt-copy p").textContent = moods[i].texte;
    };
    fader.addEventListener("input", mood);
    fader.addEventListener("change", () => { fader.value = Math.round(fader.value / 100) * 100; mood(); });
    // au clavier, une flèche = une ambiance
    fader.addEventListener("keydown", (e) => {
      const d = { ArrowRight: 100, ArrowUp: 100, ArrowLeft: -100, ArrowDown: -100 }[e.key];
      if (d) { e.preventDefault(); fader.value = +fader.value + d; mood(); }
    });
    fader.value = Math.min(1, moods.length - 1) * 100;
    mood();
  }

  /* ---------- Tarifs ---------- */
  const T = c.tarifs;
  if (T) {
    const euro = (n) => `${n.toLocaleString("fr-FR")} €`;
    const opt = (name, value, title, price, detail, checked) => {
      const b = el("b", {}, title);
      if (price) b.append(el("em", { textContent: price }));
      const l = el("label", {}, el("input", { type: "radio", name, value, checked }), b);
      if (detail) l.append(detail);
      return l;
    };
    $("#q-formules").append(...T.formules.map((f, i) => opt("f", i, f.titre, `${euro(f.prixHeure)}/h`, f.detail, !i)));
    $("#q-heures").append(...[1, 2, 3, 4].map((n) => opt("h", n, `${n} h`, "", "", n === 2)));
    $("#q-materiel").append(...T.materiel.map((m, i) => opt("m", i, m.titre, m.prix ? `+ ${euro(m.prix)}` : euro(0), m.detail, !i)));
    const form = $("#quote");
    const sum = () => {
      const f = T.formules[form.elements.f.value], h = +form.elements.h.value, m = T.materiel[form.elements.m.value];
      $("#q-total").textContent = euro(f.prixHeure * h + m.prix);
      $("#q-detail").textContent = `${h} h à ${euro(f.prixHeure)}${m.prix ? `, plus ${euro(m.prix)} de matériel` : ", matériel sur place"}`;
    };
    form.addEventListener("change", sum);
    form.addEventListener("submit", (e) => e.preventDefault());
    sum();
  }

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

  // les images arrivent après coup : on recale les repères de défilement
  const ro = new ResizeObserver(() => { clearTimeout(ro.t); ro.t = setTimeout(() => ScrollTrigger.refresh(), 150); });
  ro.observe($("main"));
})();
