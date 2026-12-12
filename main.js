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
    if (d.taille) [img.width, img.height] = d.taille; // place réservée : rien ne bouge au chargement
    img.src = d.image;
  });

  const img = (d) => {
    const n = el("img", { alt: d.alt || "", src: d.image });
    if (d.cadrage) n.style.objectPosition = d.cadrage;
    return n;
  };
  const fill = {
    affiches: (d) => el("li", {}, zoomable(el("img", { width: d.taille?.[0] || 4, height: d.taille?.[1] || 5, src: d.image, alt: `Affiche : ${d.titre}` }))),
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

  /* Liens du menu : glissement doux, seulement au clic */
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  $$('a[href^="#"]').forEach((a) => a.addEventListener("click", (e) => {
    e.preventDefault();
    const to = $(a.getAttribute("href"));
    to.scrollIntoView({ behavior: calm || Math.abs(to.getBoundingClientRect().top) > innerHeight * 3 ? "auto" : "smooth" });
  }));

  /* ---------- Mouvement ----------
     Les rubriques se figent en CSS (sticky). Ici on ne déplace que des calques, jamais la mise en page. */
  if (typeof gsap === "undefined" || calm) return;
  document.documentElement.classList.add("motion");
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
  const clamp = gsap.utils.clamp;
  const across = (trigger, extra) => ({ trigger, start: "top top", end: "bottom bottom", scrub: 0.25, invalidateOnRefresh: true, ...extra });

  /* Affiches : elles défilent de côté devant le titre */
  gsap.matchMedia().add("(min-width: 901px)", () => {
    const box = $(".affiches"), list = $(".posters"), title = $(".run-title");
    const far = () => list.scrollWidth - innerWidth;
    const size = () => { box.style.height = `${innerHeight + far()}px`; };
    size();
    ScrollTrigger.addEventListener("refreshInit", size);
    gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: across(box) })
      .to(list, { x: () => -far() }, 0)
      .to(title, { x: () => innerWidth - title.offsetWidth - innerWidth * 0.04 }, 0);
    return () => { ScrollTrigger.removeEventListener("refreshInit", size); box.style.height = ""; };
  });

  /* Musiciens : le manège marque un temps d'arrêt sur chacun, et le fond change avec lui.
     Le rouge et le jaune ne se suivent jamais. */
  const band = $(".band"), ring = $(".slices"), people = $$("li", ring), name = $(".stage-name");
  if (people.length) {
    const looks = [["black", "white"], ["red", "white"], ["white", "black"], ["yellow", "black"]];
    const step = 360 / people.length;
    people.forEach((p, i) => p.style.setProperty("--i", (i * step) / 40));
    let now = -1;
    const show = (n) => {
      if (n === now) return;
      now = n;
      const [bg, fg] = looks[n % looks.length];
      band.style.setProperty("--bg", `var(--${bg})`);
      band.style.setProperty("--fg", `var(--${fg})`);
      band.dataset.ink = fg;
      people.forEach((p, i) => p.classList.toggle("on", i === n));
      name.textContent = c.instruments[n].titre;
    };
    show(0);
    const depth = () => -parseFloat(getComputedStyle(people[0]).width) * (innerWidth <= innerHeight ? 1.5 : 2.05);
    gsap.set(ring, { z: depth, rotationX: -4, rotationY: 0 });
    const turnTo = gsap.quickTo(ring, "rotationY", { duration: 0.3, ease: "power2.out" });
    ScrollTrigger.create({
      trigger: band, start: "top top", end: "bottom bottom",
      onRefresh: () => gsap.set(ring, { z: depth() }),
      onUpdate: (s) => {
        const t = s.progress * (people.length - 1), i = Math.floor(t);
        const k = clamp(0, 1, (t - i - 0.2) / 0.6), turn = i + k * k * (3 - 2 * k);
        turnTo(-turn * step);
        show(Math.round(turn));
      },
    });
  }

  /* Événements : les tirages photo arrivent et se posent de travers sur le titre */
  const rooms = $$(".room");
  if (rooms.length) {
    const tl = gsap.timeline({ defaults: { ease: "power2.out" }, scrollTrigger: across(".adapt") });
    const lean = [-6, 5, 4, -5];
    rooms.forEach((r, i) => tl.fromTo(r,
      { y: () => innerHeight * 1.1, x: () => innerWidth * (i % 2 ? 0.2 : -0.2), rotation: i % 2 ? 32 : -32 },
      { y: 0, x: 0, rotation: lean[i % lean.length], duration: 1 }, 0.25 + i * 0.75));
    tl.to({}, { duration: 0.5 });
  }

  /* Équipe : elle monte sur scène */
  gsap.fromTo(".about-cut", { yPercent: 18 }, { yPercent: 0, ease: "none", scrollTrigger: { trigger: ".about", start: "top 75%", end: "bottom bottom", scrub: 0.25 } });

  /* Galerie : le titre traverse l'écran, les bandes glissent en sens inverse */
  gsap.fromTo(".photos .title", { x: () => innerWidth * 0.55 }, { x: () => -innerWidth * 0.12, ease: "none", scrollTrigger: { trigger: ".photos", start: "top bottom", end: "center center", scrub: 0.25, invalidateOnRefresh: true } });
  $$(".reel").forEach((r, i) => {
    const far = () => -(r.scrollWidth - innerWidth * 1.08) * 0.8;
    gsap.fromTo(r, { x: () => (i % 2 ? far() : 0) }, { x: () => (i % 2 ? 0 : far()), ease: "none",
      scrollTrigger: { trigger: "#reels", start: "top bottom", end: "bottom top", scrub: 0.25, invalidateOnRefresh: true } });
  });

  /* Références : les logos s'allument un par un */
  $$(".logos li").forEach((n, i) => n.style.setProperty("--i", i));
  ScrollTrigger.create({ trigger: ".logos", start: "top 80%", once: true, onEnter: () => $(".logos").classList.add("neon") });

  /* Menu : caché en descendant, visible en remontant, dans la couleur de la rubrique */
  const nav = $(".nav"), inks = $$("[data-ink]");
  let marks = [], from = scrollY;
  const ink = () => {
    const at = marks.findLast((m) => m.top <= scrollY + 50);
    if (at) nav.style.setProperty("--ink", `var(--${at.n.dataset.ink})`);
  };
  const measure = () => { marks = inks.map((n) => ({ n, top: n.getBoundingClientRect().top + scrollY })); ink(); };
  ScrollTrigger.addEventListener("refresh", measure);
  addEventListener("scroll", () => {
    const d = scrollY - from;
    if (Math.abs(d) < 12) return; // petits tremblements ignorés
    from = scrollY;
    const away = d > 0 && scrollY > innerHeight * 0.3;
    nav.classList.toggle("away", away);
    if (!away) ink();
  }, { passive: true });
  measure();
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
})();
