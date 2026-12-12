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
    const res = await fetch("content.json", { cache: "no-cache" });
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
    const n = el("img", { loading: "lazy", alt: d.alt || "", src: d.image });
    if (d.cadrage) n.style.objectPosition = d.cadrage;
    return n;
  };
  const fill = {
    affiches: (d) => el("li", {}, zoomable(el("img", { src: d.image, alt: `Affiche : ${d.titre}` }))),
    lieux: (d) => el("li", { className: d.couleur ? "couleur" : "" },
      d.logo ? el("img", { src: d.logo, alt: d.titre }) : el("span", { textContent: d.titre })),
    lieuxFond: (d) => img(d),
    ambiances: (d) => el("figure", { className: "room" }, el("div", { className: "room-pic" }, img(d)), el("figcaption", { textContent: d.titre })),
    instruments: (d, i) => el("li", { className: `duo ${["jaune", "rouge", "nb"][i % 3]}` }, img(d), el("span", { textContent: d.titre })),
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

  /* On s'adapte à tout : le nom de la photo affichée s'allume */
  const rooms = $$(".room");
  const names = (c.ambiances || []).map((d) => el("li", { textContent: d.titre }));
  $("#adapt-names").append(...names);
  const lit = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) names.forEach((n, i) => n.classList.toggle("on", rooms[i] === e.target));
  }), { rootMargin: "-50% 0px -50% 0px" });
  rooms.forEach((n) => lit.observe(n));
  if (names[0]) names[0].classList.add("on");

  for (let i = 0; i < 12; i++) $(".ticker-in").append(el("span", { textContent: "JAM ESSEC" }), el("i"));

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
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let shown = null;
    const count = (to) => { // le total défile jusqu'à sa nouvelle valeur
      cancelAnimationFrame(count.f);
      if (shown === null || still) { shown = to; $("#q-total").textContent = euro(to); return; }
      const from = shown, t0 = performance.now();
      const step = (t) => {
        const k = Math.min(1, Math.max(0, (t - t0) / 450));
        shown = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)));
        $("#q-total").textContent = euro(shown);
        if (k < 1) count.f = requestAnimationFrame(step);
      };
      count.f = requestAnimationFrame(step);
    };
    const sum = () => {
      const f = T.formules[form.elements.f.value], h = +form.elements.h.value, m = T.materiel[form.elements.m.value];
      count(f.prixHeure * h + m.prix);
      $("#q-detail").textContent = `${h} h à ${euro(f.prixHeure)}${m.prix ? `, plus ${euro(m.prix)} de matériel` : ", matériel sur place"}`;
    };
    form.addEventListener("change", sum);
    form.addEventListener("submit", (e) => e.preventDefault());
    sum();
  }

  /* Sans souris : la vraie couleur arrive quand l'image passe au centre de l'écran */
  if (matchMedia("(hover: none)").matches) {
    const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle("on", e.isIntersecting)), { rootMargin: "-35% 0px -35% 0px", threshold: 0.3 });
    $$(".slices .duo").forEach((p) => io.observe(p));
  }

  /* ---------- Mouvement ---------- */
  if (typeof gsap === "undefined" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.documentElement.classList.add("motion");
  gsap.registerPlugin(ScrollTrigger);

  // Titres : chaque mot monte derrière un masque
  $$("h2.title").forEach((t) => {
    const words = t.textContent.split(/[ \n]+/).filter(Boolean);
    t.textContent = "";
    words.forEach((w, i) => {
      const inner = el("span", { textContent: w });
      inner.style.transitionDelay = `${i * 70}ms`;
      t.append(el("span", { className: "word" }, inner), " ");
    });
  });
  // Les groupes entrent en cascade quand ils arrivent à l'écran
  $$(".logos > *, .slices > *, .opts > *").forEach((n) => n.style.setProperty("--i", [...n.parentNode.children].indexOf(n)));
  const seen = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    (e.target.reveal || [e.target]).forEach((n) => n.classList.add("in"));
    seen.unobserve(e.target);
  }), { threshold: 0.15, rootMargin: "0px 0px -8% 0px" });
  $$("h2.title, .logos, .slices, .opts, .about-cut").forEach((n) => { n.classList.add("anim"); seen.observe(n); });
  // une image masquée par clip-path n'est jamais « visible » : on surveille son parent
  $$(".room-pic, .total, .contact-photo").forEach((n) => { n.classList.add("anim"); n.parentNode.reveal = [n]; seen.observe(n.parentNode); });

  // Accueil : le groupe saute en place, les lettres bougent comme un égaliseur
  gsap.from(".hero-cut", { y: 260, duration: 0.9, ease: "back.out(1.2)", delay: 0.15 });
  const beat = gsap.timeline({ paused: true });
  $$(".logo span").forEach((s, i) => beat.to(s, { scaleY: [0.86, 0.93, 0.82][i], duration: [0.42, 0.56, 0.48][i], ease: "sine.inOut", yoyo: true, repeat: -1 }, 1.4 + i * 0.12));
  ScrollTrigger.create({ trigger: ".hero", start: "top bottom", end: "bottom top", onToggle: (s) => { beat.paused(!s.isActive); $(".hero").classList.toggle("off", !s.isActive); } });

  if (matchMedia("(hover: hover)").matches) {
    const shift = gsap.quickTo(".hero-cut", "x", { duration: 0.6, ease: "power3" });
    const back = gsap.quickTo(".logo", "x", { duration: 0.8, ease: "power3" });
    $(".hero").addEventListener("pointermove", (e) => { const k = e.clientX / innerWidth - 0.5; shift(k * 34); back(k * -16); });
  }

  // Bandeau et affiches réagissent à la vitesse de défilement
  const band = gsap.to(".ticker-in", { xPercent: -50, duration: 24, ease: "none", repeat: -1 });
  const tilt = gsap.quickTo(".posters li", "rotation", { duration: 0.5, ease: "power3" });
  let rest;
  ScrollTrigger.create({ start: 0, end: "max", onUpdate: (s) => {
    const v = s.getVelocity();
    gsap.to(band, { timeScale: gsap.utils.clamp(-7, 7, (v < 0 ? -1 : 1) + v / 350), duration: 0.2, overwrite: true });
    tilt(gsap.utils.clamp(-5, 5, v / -500));
    clearTimeout(rest);
    rest = setTimeout(() => { tilt(0); gsap.to(band, { timeScale: v < 0 ? -1 : 1, duration: 0.8, overwrite: true }); }, 120);
  } });

  // Affiches : la section se fige, les affiches défilent devant le titre
  gsap.matchMedia().add("(min-width: 901px)", () => {
    const list = $(".posters"), title = $(".run-title");
    const far = () => list.scrollWidth - innerWidth;
    gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: { trigger: ".run", pin: true, start: "top top", end: () => `+=${far()}`, scrub: 0.6, invalidateOnRefresh: true, refreshPriority: 1 },
    })
      .to(list, { x: () => -far() }, 0)
      .to(title, { x: () => innerWidth - title.offsetWidth - innerWidth * 0.04 }, 0);
  });

  $$(".room img").forEach((p) => gsap.fromTo(p, { scale: 1.12 }, { scale: 1, ease: "none", scrollTrigger: { trigger: p.parentNode, start: "top bottom", end: "bottom center", scrub: true } }));
  gsap.fromTo(".clients-bg", { yPercent: -8 }, { yPercent: 8, ease: "none", scrollTrigger: { trigger: ".clients", start: "top bottom", end: "bottom top", scrub: true } });

  $$(".reel").forEach((r, i) => {
    const far = () => -(r.scrollWidth - innerWidth);
    gsap.fromTo(r, { x: () => (i % 2 ? far() : 0) }, { x: () => (i % 2 ? 0 : far()), ease: "none",
      scrollTrigger: { trigger: "#reels", start: "top bottom", end: "bottom top", scrub: 0.8, invalidateOnRefresh: true } });
  });

  // les images arrivent après coup : on recale les repères de défilement
  const ro = new ResizeObserver(() => { clearTimeout(ro.t); ro.t = setTimeout(() => ScrollTrigger.refresh(), 200); });
  $$("main > section:not(.affiches)").forEach((s) => ro.observe(s));
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
})();
