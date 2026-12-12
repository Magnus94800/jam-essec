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

  const rays = [];
  for (let i = 0; i < 24; i++) {
    const a = ((i + rnd() * 0.5) / 24) * Math.PI * 2;
    const r = i % 2 ? 9 + rnd() * 7 : 150 + rnd() * 50;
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

  const img = (d) => {
    const n = el("img", { decoding: "sync", alt: d.alt || "", src: d.image });
    if (d.cadrage) n.style.objectPosition = d.cadrage;
    return n;
  };
  const fill = {
    affiches: (d) => el("li", {}, zoomable(el("img", { src: d.image, alt: `Affiche : ${d.titre}` }))),
    lieux: (d) => el("li", { className: d.couleur ? "couleur" : "" },
      d.logo ? el("img", { src: d.logo, alt: d.titre }) : el("span", { textContent: d.titre })),
    lieuxFond: (d) => img(d),
    ambiances: (d) => el("figure", { className: "room" }, zoomable(img(d)), el("figcaption", { textContent: d.titre })),
    instruments: (d) => el("li", { className: "duo nb" }, img(d), el("span", { textContent: d.titre })),
  };
  function zoomable(node, cls = "") {
    const b = el("button", { type: "button", className: cls }, node);
    b.addEventListener("click", () => {
      const src = $("img", b);
      Object.assign($("img", zoom), { src: src.src, alt: src.alt });
      zoom.showModal();
    });
    return b;
  }
  const zoom = $(".zoom");
  $(".zoom-close").addEventListener("click", () => zoom.close());
  zoom.addEventListener("click", (e) => e.target === zoom && zoom.close());

  $$("[data-list]").forEach((box) => box.append(...(c[box.dataset.list] || []).map(fill[box.dataset.list])));

  /* Logos : même surface visuelle pour tous, quelle que soit leur forme */
  $$(".logos img").forEach((n) => {
    const fit = () => {
      const ratio = n.naturalWidth / n.naturalHeight;
      if (ratio) n.style.setProperty("--w", Math.pow(ratio, 0.56).toFixed(3));
    };
    n.complete ? fit() : n.addEventListener("load", fit);
  });

  /* Galerie : trois bandes qui glissent en sens inverse */
  const all = c.photos || [], per = Math.ceil(all.length / 3);
  for (let i = 0; i < all.length; i += per)
    $("#reels").append(el("div", { className: "reel" },
      ...all.slice(i, i + per).map((d) => zoomable(img(d), `duo ${d.filtre || ""} ${d.format || "large"}`))));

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
      const line = (a, b) => [el("dt", { textContent: a }), el("dd", { textContent: b })];
      $("#q-lines").replaceChildren(
        ...line(`Concert ${f.titre.toLowerCase()}, ${h} h`, euro(f.prixHeure * h)),
        ...line(m.prix ? "Matériel et transport" : "Matériel déjà sur place", euro(m.prix)));
    };
    form.addEventListener("change", sum);
    form.addEventListener("submit", (e) => e.preventDefault());
    sum();
  }

  /* ---------- Mouvement ----------
     Les photos sont toujours affichées d'emblée : seul le défilement les fait bouger. */
  if (typeof gsap === "undefined" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.documentElement.classList.add("motion");
  gsap.registerPlugin(ScrollTrigger);
  const clamp = gsap.utils.clamp;

  /* Affiches : la section se fige, les affiches défilent devant le titre */
  gsap.matchMedia().add("(min-width: 901px)", () => {
    const list = $(".posters"), title = $(".run-title");
    const far = () => list.scrollWidth - innerWidth;
    gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: { trigger: ".run", pin: true, start: "top top", end: () => `+=${far()}`, scrub: 0.4, invalidateOnRefresh: true, refreshPriority: 3 },
    })
      .to(list, { x: () => -far() }, 0)
      .to(title, { x: () => innerWidth - title.offsetWidth - innerWidth * 0.04 }, 0);
  });

  /* Musiciens : le manège marque un temps d'arrêt sur chacun, et le fond change avec lui.
     Le rouge et le jaune ne se suivent jamais. */
  const band = $(".band"), stage = $(".stage"), ring = $(".slices"), people = $$("li", ring), name = $(".stage-name");
  if (people.length) {
    const looks = [["black", "white"], ["red", "white"], ["white", "black"], ["yellow", "black"]];
    const step = 360 / people.length;
    people.forEach((p, i) => p.style.setProperty("--i", (i * step) / 40));
    let now = -1;
    const show = (n) => {
      if (n === now) return;
      now = n;
      const [bg, fg] = looks[n % looks.length];
      stage.style.setProperty("--bg", `var(--${bg})`);
      stage.style.setProperty("--fg", `var(--${fg})`);
      band.dataset.ink = fg;
      people.forEach((p, i) => p.classList.toggle("on", i === n));
      name.textContent = c.instruments[n].titre;
      gsap.fromTo(name, { yPercent: 45, scaleY: 0.4 }, { yPercent: 0, scaleY: 1, duration: 0.35, ease: "back.out(2)", transformOrigin: "50% 100%", overwrite: true });
    };
    show(0);
    ScrollTrigger.create({
      trigger: stage, pin: true, start: "top top", end: () => `+=${innerHeight * 0.42 * people.length}`, refreshPriority: 2,
      onUpdate: (s) => {
        const t = s.progress * (people.length - 1), i = Math.floor(t), f = t - i;
        const k = clamp(0, 1, (f - 0.2) / 0.6), turn = i + k * k * (3 - 2 * k);
        gsap.to(ring, { "--a": -turn * step, duration: 0.35, ease: "power2.out", overwrite: true });
        show(Math.round(turn));
      },
    });
  }

  /* Événements : les tirages photo arrivent et se posent de travers sur le titre */
  const rooms = $$(".room");
  if (rooms.length) {
    const tl = gsap.timeline({
      defaults: { ease: "power2.out" },
      scrollTrigger: { trigger: ".scenes", pin: true, start: "top top", end: () => `+=${innerHeight * 0.6 * rooms.length}`, scrub: 0.4, invalidateOnRefresh: true, refreshPriority: 1 },
    });
    const lean = [-6, 5, 4, -5];
    rooms.forEach((r, i) => tl.fromTo(r,
      { y: () => innerHeight * 1.1, x: () => innerWidth * (i % 2 ? 0.2 : -0.2), rotation: i % 2 ? 32 : -32 },
      { y: 0, x: 0, rotation: lean[i % lean.length], duration: 1 }, 0.25 + i * 0.75));
    tl.to({}, { duration: 0.5 });
  }

  /* Équipe : elle monte sur scène */
  gsap.fromTo(".about-cut", { yPercent: 22, scale: 0.86 }, { yPercent: 0, scale: 1, transformOrigin: "50% 100%", ease: "none", scrollTrigger: { trigger: ".about", start: "top 75%", end: "bottom bottom", scrub: 0.3 } });

  /* Galerie : le titre traverse l'écran, les bandes glissent en sens inverse */
  gsap.fromTo(".photos .title", { x: () => innerWidth * 0.55 }, { x: () => -innerWidth * 0.12, ease: "none", scrollTrigger: { trigger: ".photos", start: "top bottom", end: "center center", scrub: 0.3, invalidateOnRefresh: true } });
  $$(".reel").forEach((r, i) => {
    const far = () => -(r.scrollWidth - innerWidth * 1.08) * 0.8;
    gsap.fromTo(r, { x: () => (i % 2 ? far() : 0) }, { x: () => (i % 2 ? 0 : far()), ease: "none",
      scrollTrigger: { trigger: "#reels", start: "top bottom", end: "bottom top", scrub: 0.4, invalidateOnRefresh: true } });
  });

  /* Références : les logos s'allument un par un */
  $$(".logos li").forEach((n, i) => n.style.setProperty("--i", i));
  ScrollTrigger.create({ trigger: ".logos", start: "top 80%", once: true, onEnter: () => $(".logos").classList.add("neon") });
  gsap.fromTo(".clients-bg", { yPercent: -8 }, { yPercent: 8, ease: "none", scrollTrigger: { trigger: ".clients", start: "top bottom", end: "bottom top", scrub: true } });
  gsap.fromTo(".contact-photo img", { scale: 1.3 }, { scale: 1, ease: "none", scrollTrigger: { trigger: ".contact", start: "top bottom", end: "bottom bottom", scrub: true } });

  /* Vitesse de défilement : les affiches penchent. Le menu suit la direction. */
  const tilt = gsap.quickTo(".posters li", "rotation", { duration: 0.5, ease: "power3" });
  const nav = $(".nav"), inks = $$("[data-ink]");
  const ink = () => {
    const at = inks.find((n) => { const b = n.getBoundingClientRect(); return b.top <= 50 && b.bottom > 50; });
    if (at) nav.style.setProperty("--ink", `var(--${at.dataset.ink})`);
  };
  let rest;
  ScrollTrigger.create({ start: 0, end: "max", onUpdate: (s) => {
    const v = s.getVelocity();
    nav.classList.toggle("away", s.direction > 0 && scrollY > innerHeight * 0.3);
    ink();
    tilt(clamp(-5, 5, v / -500));
    clearTimeout(rest);
    rest = setTimeout(() => { tilt(0); ink(); }, 120);
  } });
  ink();

  // les images arrivent après coup : on recale les repères de défilement
  const ro = new ResizeObserver(() => { clearTimeout(ro.t); ro.t = setTimeout(() => ScrollTrigger.refresh(), 200); });
  $$("main > section:not(.affiches, .band, .adapt), .posters").forEach((s) => ro.observe(s));
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
})();
