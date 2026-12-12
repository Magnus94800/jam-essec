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

  // Bandeau : deux moitiés identiques pour boucler sans couture
  for (let i = 0; i < 16; i++) $(".ticker-in").append(el("span", { textContent: "JAM ESSEC" }), el("i"));

  // Étoiles de l'accueil : position, taille et rythme de clignotement
  for (let i = 0; i < 16; i++) {
    const s = el("i");
    const side = i % 2 ? 78 + rnd() * 20 : 2 + rnd() * 20;
    s.style.cssText = `left:${side.toFixed(1)}%;top:${(8 + ((i * 11.5) % 84)).toFixed(1)}%;--s:${(0.5 + rnd()).toFixed(2)};animation-delay:${(-rnd() * 3).toFixed(2)}s;animation-duration:${(1.6 + rnd() * 1.6).toFixed(2)}s`;
    $(".stars").append(s);
  }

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
    ambiances: (d) => el("figure", { className: "room" }, img(d), el("figcaption", { textContent: d.titre })),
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

  /* Accueil : les lettres bougent comme un égaliseur, le groupe avance quand on descend */
  gsap.from(".hero-cut", { y: 160, duration: 0.6, ease: "back.out(1.3)" });
  const beat = gsap.timeline({ paused: true });
  $$(".logo span").forEach((s, i) => beat.to(s, { scaleY: [0.86, 0.93, 0.82][i], duration: [0.42, 0.56, 0.48][i], ease: "sine.inOut", yoyo: true, repeat: -1 }, 1.2 + i * 0.12));
  ScrollTrigger.create({ trigger: ".hero", start: "top bottom", end: "bottom top", onToggle: (s) => { beat.paused(!s.isActive); $(".hero").classList.toggle("off", !s.isActive); } });
  gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } })
    .to(".hero-cut", { scale: 1.22 }, 0)
    .to(".logo", { yPercent: 38 }, 0);
  if (matchMedia("(hover: hover)").matches) {
    const shift = gsap.quickTo(".hero-cut", "x", { duration: 0.6, ease: "power3" });
    const back = gsap.quickTo(".logo", "x", { duration: 0.8, ease: "power3" });
    $(".hero").addEventListener("pointermove", (e) => { const k = e.clientX / innerWidth - 0.5; shift(k * 34); back(k * -16); });
  }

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

  /* Événements : un projecteur balaie le noir, puis s'ouvre sur toute la scène */
  const rooms = $$(".room");
  if (rooms.length) {
    const tl = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: { trigger: ".scenes", pin: true, start: "top top", end: () => `+=${innerHeight * 1.05 * rooms.length}`, scrub: 0.4, refreshPriority: 1 },
    });
    // écran en hauteur : chaque nom prend toute la largeur
    document.fonts?.ready.then(() => rooms.forEach((r) => {
      const f = $("figcaption", r), size = parseFloat(getComputedStyle(f).fontSize);
      r.style.setProperty("--fit", Math.min(52, (size / f.offsetWidth) * 89).toFixed(1));
    }));
    const path = [["12% 28%", "72% 42%"], ["88% 70%", "30% 45%"], ["10% 75%", "55% 40%"], ["90% 25%", "45% 55%"]];
    rooms.forEach((r, i) => {
      const [a, b] = path[i % path.length], t = i * 1.5 + 0.15;
      tl.fromTo(r, { clipPath: `circle(0% at ${a})` }, { clipPath: `circle(17% at ${b})`, duration: 0.5 }, t)
        .to(r, { clipPath: "circle(75% at 50% 50%)", duration: 0.45, ease: "power2.in" }, t + 0.5)
        .fromTo($("img", r), { scale: 1.3 }, { scale: 1, duration: 1.2 }, t)
        .fromTo($("figcaption", r), { x: () => innerWidth * (i % 2 ? -1 : 1) }, { x: 0, duration: 0.45, ease: "power2.out" }, t + 0.6);
    });
    tl.to({}, { duration: 0.35 });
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

  /* Vitesse de défilement : le bandeau accélère, les affiches penchent. Le menu suit la direction. */
  const run = gsap.to(".ticker-in", { xPercent: -50, duration: 24, ease: "none", repeat: -1 });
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
    gsap.to(run, { timeScale: clamp(-7, 7, (v < 0 ? -1 : 1) + v / 350), duration: 0.2, overwrite: true });
    tilt(clamp(-5, 5, v / -500));
    clearTimeout(rest);
    rest = setTimeout(() => { tilt(0); ink(); gsap.to(run, { timeScale: v < 0 ? -1 : 1, duration: 0.8, overwrite: true }); }, 120);
  } });
  ink();

  // les images arrivent après coup : on recale les repères de défilement
  const ro = new ResizeObserver(() => { clearTimeout(ro.t); ro.t = setTimeout(() => ScrollTrigger.refresh(), 200); });
  $$("main > section:not(.affiches, .band, .adapt), .posters").forEach((s) => ro.observe(s));
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
})();
