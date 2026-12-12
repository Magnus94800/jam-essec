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

  /* Sans souris : la vraie couleur arrive quand l'image passe au centre de l'écran */
  if (matchMedia("(hover: none)").matches) {
    const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle("on", e.isIntersecting)), { rootMargin: "-35% 0px -35% 0px", threshold: 0.3 });
    $$(".slices .duo").forEach((p) => io.observe(p));
  }

  /* ---------- Défilement : seules les affiches et la galerie bougent, au rythme de la page ---------- */
  if (typeof gsap === "undefined" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.documentElement.classList.add("motion");
  gsap.registerPlugin(ScrollTrigger);

  gsap.matchMedia().add("(min-width: 901px)", () => {
    const list = $(".posters"), title = $(".run-title");
    const far = () => list.scrollWidth - innerWidth;
    gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: { trigger: ".run", pin: true, start: "top top", end: () => `+=${far()}`, scrub: true, invalidateOnRefresh: true, refreshPriority: 1 },
    })
      .to(list, { x: () => -far() }, 0)
      .to(title, { x: () => innerWidth - title.offsetWidth - innerWidth * 0.04 }, 0);
  });

  $$(".reel").forEach((r, i) => {
    const far = () => -(r.scrollWidth - innerWidth) * 0.6;
    gsap.fromTo(r, { x: () => (i % 2 ? far() : 0) }, { x: () => (i % 2 ? 0 : far()), ease: "none",
      scrollTrigger: { trigger: "#reels", start: "top bottom", end: "bottom top", scrub: true, invalidateOnRefresh: true } });
  });

  // les images arrivent après coup : on recale les repères de défilement
  const ro = new ResizeObserver(() => { clearTimeout(ro.t); ro.t = setTimeout(() => ScrollTrigger.refresh(), 200); });
  $$("main > section:not(.affiches), .posters").forEach((s) => ro.observe(s));
})();
