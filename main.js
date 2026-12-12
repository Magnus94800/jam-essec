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
    live: strip,
    instruments: (d) => el("li", { className: "duo nb" }, img(d), el("span", { textContent: d.titre })),
  };
  /* Vidéo de concert : muette par défaut, le clic ouvre ou coupe le son */
  function strip(d) {
    const v = el("video", { muted: true, loop: true, playsInline: true, preload: "none", poster: d.image });
    v.setAttribute("muted", ""); // Safari lit l'attribut pour autoriser la lecture automatique
    v.dataset.src = d.video;
    const label = el("span", { textContent: "Écouter" });
    const b = el("button", { type: "button" }, v, el("span", { className: "strip-sound" },
      el("span", { className: "eq" }, el("i"), el("i"), el("i")), label));
    b.setAttribute("aria-label", `Écouter JAM : ${d.alt}`);
    b.setAttribute("aria-pressed", "false");
    const li = el("li", { className: d.large ? "strip wide" : "strip" }, b);
    li.sound = (on) => {
      v.muted = !on;
      li.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on);
      label.textContent = on ? "Couper le son" : "Écouter";
      wall();
    };
    b.addEventListener("click", () => {
      const on = v.muted || v.paused;
      $$(".strip").forEach((s) => s !== li && s.sound(false));
      li.sound(on);
      if (!on) return;
      if (!v.src) v.src = v.dataset.src;
      v.currentTime = 0; // on écoute depuis le début
      v.play().catch(() => li.sound(false));
    });
    return li;
  }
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

  /* Mur de vidéos : deux vidéos larges se partagent une colonne ; celle qu'on écoute prend plus de place */
  function wall() {
    const ul = $(".strips");
    const cols = [];
    const rows = [1, 1];
    let half = 0; // 1 = la colonne attend sa deuxième vidéo large
    $$(".strip", ul).forEach((s) => {
      const on = s.classList.contains("on");
      const wide = s.classList.contains("wide");
      if (!wide || !half) cols.push(wide ? 1.6 : 1);
      if (on) cols[cols.length - 1] *= 1.5;
      if (on && wide) rows[half] = 1.7;
      half = wide && !half ? 1 : 0;
    });
    ul.style.setProperty("--cols", cols.map((n) => `${n}fr`).join(" "));
    ul.style.setProperty("--rows", rows.map((n) => `${n}fr`).join(" "));
    ul.classList.toggle("play", !!$(".strip.on", ul));
  }
  wall();

  /* Égaliseur derrière le titre : niveaux calculés à l'avance (video/niveaux.json), 12 par seconde */
  const bars = $(".bars");
  bars.append(...Array.from({ length: 20 }, () => el("i")));
  let levels, dancing;
  function dance() {
    const s = $(".strip.on") || $$(".strip").find((x) => !$("video", x).paused);
    const row = s && levels?.[$("video", s).dataset.src]?.[Math.floor($("video", s).currentTime * 12)];
    if (!row) return;
    const size = s.classList.contains("on") ? 0.095 : 0.045; // discret tant qu'on n'écoute pas
    [...bars.children].forEach((b, i) => { b.style.transform = `scaleY(${(0.1 + row[i] * size).toFixed(2)})`; });
  }
  new IntersectionObserver(([e]) => {
    clearInterval(dancing);
    if (!e.isIntersecting) return;
    levels ??= fetch("video/niveaux.json").then((r) => r.json()).then((d) => { levels = d; }).catch(() => {}) && {};
    dancing = setInterval(dance, 83);
  }).observe($(".live"));

  /* Vidéos : chargées et lues seulement quand on les voit, arrêtées dès qu'on s'éloigne */
  const auto = !matchMedia("(prefers-reduced-motion: reduce)").matches && !navigator.connection?.saveData;
  const watch = new IntersectionObserver((list) => list.forEach(({ target, isIntersecting }) => {
    const v = $("video", target);
    if (!isIntersecting) { v.pause(); target.sound(false); return; }
    if (!auto) return;
    if (!v.src) v.src = v.dataset.src;
    v.play().catch(() => {}); // lecture refusée (économie d'énergie) : l'image reste, le clic marche
  }), { threshold: 0.25 });
  $$(".strip").forEach((s) => watch.observe(s));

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
  const bar = () => $(".nav").offsetHeight; // la bande de menu couvre le haut de l'écran
  const across = (trigger, extra) => ({ trigger, start: () => `top ${bar()}`, end: "bottom bottom", scrub: 0.25, invalidateOnRefresh: true, ...extra });

  /* Affiches : elles défilent de côté devant le titre */
  gsap.matchMedia().add("(min-width: 901px)", () => {
    const box = $(".affiches"), list = $(".posters"), title = $(".run-title");
    const far = () => list.scrollWidth - innerWidth;
    const size = () => { box.style.height = `${$(".run").offsetHeight + far()}px`; };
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
      people.forEach((p, i) => p.classList.toggle("on", i === n));
      name.textContent = c.instruments[n].titre;
    };
    show(0);
    const depth = () => -parseFloat(getComputedStyle(people[0]).width) * (innerWidth <= innerHeight ? 1.5 : 2.05);
    gsap.set(ring, { z: depth, rotationX: -4, rotationY: 0 });
    const turnTo = gsap.quickTo(ring, "rotationY", { duration: 0.3, ease: "power2.out" });
    ScrollTrigger.create({
      trigger: band, start: () => `top ${bar()}`, end: "bottom bottom",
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
    // centrage en % : reste juste même si les photos se chargent après
    gsap.set(rooms, { xPercent: -50, yPercent: -50 });
    rooms.forEach((r, i) => tl.fromTo(r,
      { y: () => innerHeight * 1.1, x: () => innerWidth * (i % 2 ? 0.2 : -0.2), rotation: i % 2 ? 32 : -32 },
      { y: 0, x: 0, rotation: lean[i % lean.length], duration: 1 }, 0.25 + i * 0.75));
    tl.to({}, { duration: 0.5 });
  }

  /* En live : les bandes montent l'une après l'autre (écrans larges seulement) */
  gsap.matchMedia().add("(min-aspect-ratio: 1/1)", () => {
    gsap.fromTo(".strip", { yPercent: (i) => 20 + i * 15 }, { yPercent: 0, ease: "none", scrollTrigger: { trigger: ".live", start: "top 90%", end: () => `top ${bar() + 40}px`, scrub: 0.25, invalidateOnRefresh: true } });
  });

  /* Galerie : le titre traverse l'écran, les bandes glissent en sens inverse */
  gsap.fromTo(".photos .title", { x: () => innerWidth * 0.5 }, { x: 0, ease: "none", scrollTrigger: { trigger: ".photos", start: "top 85%", end: "top 30%", scrub: 0.25, invalidateOnRefresh: true } });
  $$(".reel").forEach((r, i) => {
    const far = () => -(r.scrollWidth - innerWidth * 1.08) * 0.8;
    gsap.fromTo(r, { x: () => (i % 2 ? far() : 0) }, { x: () => (i % 2 ? 0 : far()), ease: "none",
      scrollTrigger: { trigger: "#reels", start: "top bottom", end: "bottom top", scrub: 0.25, invalidateOnRefresh: true } });
  });

  /* Références : les logos s'allument un par un */
  $$(".logos li").forEach((n, i) => n.style.setProperty("--i", i));
  ScrollTrigger.create({ trigger: ".logos", start: "top 80%", once: true, onEnter: () => $(".logos").classList.add("neon") });

  document.fonts?.ready.then(() => ScrollTrigger.refresh());
})();
