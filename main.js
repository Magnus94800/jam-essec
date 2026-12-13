(async () => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  // Construit les éléments sans innerHTML : le contenu vient de l'espace admin.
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
  if ($(".shard")) $(".shard").innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points="${rays.join(" ")}" style="fill:var(--yellow)"/></svg>`;

  /* ---------- Contenu ----------
     Tout vient de content.json. Dans l'espace admin, le site tourne dans un cadre et lit le brouillon en cours. */
  let admin = null;
  try { admin = window.parent !== window && window.parent.JAM_ADMIN; } catch (e) { /* cadre d'un autre site */ }
  let c;
  try {
    if (admin) c = admin.contenu();
    else {
      const res = await (window.JAM_CONTENU || fetch("content.json", { cache: "no-cache" }));
      if (!res.ok) throw new Error(res.status);
      c = await res.json();
    }
  } catch (e) {
    console.error("content.json illisible", e);
    return;
  }
  const file = (p) => (admin && p ? admin.fichier(p) : p) || "";
  const fr = (s) => String(s ?? "").replace(/ ([?!:;€»])/g, " $1").replace(/« /g, "« "); // espaces insécables
  const url = (s) => (/^(https?:|mailto:|tel:|#|[\w./-]+$)/i.test(s || "") ? s : "#");

  /* Couleurs et textes : rejoués en direct par l'espace admin */
  const P = { noir: "black", blanc: "white", rouge: "red", jaune: "yellow" };
  function paint(c) {
    const r = document.documentElement.style;
    for (const k in P) if (c.couleurs?.[k]) r.setProperty(`--${P[k]}`, c.couleurs[k]);
    if (c.couleurs?.rouge && c.couleurs.rouge !== "#e3170a") r.setProperty("--red-photo", c.couleurs.rouge);
    else r.removeProperty("--red-photo");
  }
  function write(c) {
    $$("[data-text]").forEach((n) => {
      const s = c.textes?.[n.dataset.text];
      if (s === undefined) return;
      n.textContent = fr(s);
      n.hidden = !s;
    });
  }
  paint(c);
  write(c);
  if (admin) window.JAM_SITE = { paint, write };

  /* Rubriques : ordre, visibilité et couleur de fond */
  const main = $("main");
  const needs = { affiches: "affiches", photos: "photos", live: "live", musiciens: "instruments", ambiances: "ambiances", lieux: "lieux" };
  if ($(".hero")) (c.rubriques || []).forEach((r) => {
    let s = r.libre ? free(r) : document.getElementById(r.id);
    if (!s) return;
    const bulbs = r.id === "contact" && $(".bulbs");
    if (!r.visible || (needs[r.id] && !c[needs[r.id]]?.length)) { s.remove(); if (bulbs) bulbs.remove(); return; }
    if (bulbs) main.append(bulbs);
    main.append(s);
    if (r.fond) tint(s, r);
  });
  function tint(s, r) {
    const v = (k) => c.couleurs?.[k] || { noir: "#0b0b0b", blanc: "#ffffff", rouge: "#e3170a", jaune: "#ffd500" }[k];
    const dark = r.fond === "noir" || r.fond === "rouge";
    s.style.background = v(r.fond);
    s.style.color = v(dark ? "blanc" : "noir");
    // rubriques claires d'origine : noir et blanc s'inversent sur un fond sombre
    if (dark && ["tarifs", "contact"].includes(r.id)) {
      s.style.setProperty("--black", v("blanc"));
      s.style.setProperty("--white", v("noir"));
      s.style.setProperty("--prix", v("rouge"));
      if (r.fond === "rouge") s.style.setProperty("--red", v("blanc"));
    }
    if (r.id === "affiches" && r.fond === "rouge") s.style.setProperty("--red", v("blanc"));
    if (r.libre && !dark) { s.style.setProperty("--lien-fond", v("noir")); s.style.setProperty("--lien-texte", v("blanc")); }
  }
  /* Rubrique ajoutée depuis l'espace admin : titre, texte, bouton, photos et vidéos */
  function free(r) {
    const s = el("section", { className: "libre", id: r.id });
    if (r.titre) s.append(el("h2", { className: "title", textContent: fr(r.titre) }));
    const body = el("div", { className: "libre-corps" }), text = el("div");
    if (r.texte) text.append(el("p", { className: "libre-texte", textContent: fr(r.texte) }));
    if (r.bouton && r.lien) text.append(link(el("a", { className: "libre-lien", textContent: fr(r.bouton) }), r.lien));
    if (text.childElementCount) body.append(text);
    const medias = (r.medias || []).filter((m) => m.image || m.video);
    if (medias.length) {
      body.append(el("ul", { className: "libre-medias" }, ...medias.map((m, i) => {
        const li = el("li", { className: m.entiere ? "entiere" : "" }, m.video
          ? el("video", { src: file(m.video), poster: file(m.image), controls: true, playsInline: true, preload: "none" })
          : zoomable(img(m)));
        li.dataset.edit = `${r.id}.${i}`;
        return li;
      })));
      if (text.childElementCount) s.classList.add("cote");
    }
    s.append(body);
    return s;
  }
  function link(a, to) {
    const mail = /^[^\s@/:]+@[^\s@/]+\.[a-z]+$/i.test(to || ""), tel = /^\+?[\d .]{9,}$/.test(to || "");
    a.href = mail ? `mailto:${to}` : tel ? `tel:${to.replace(/[ .]/g, "")}` : url(to);
    if (/^https?:/.test(a.href) && !a.href.startsWith(location.origin)) { a.target = "_blank"; a.rel = "noopener"; }
    return a;
  }

  $$("[data-content]").forEach((img) => {
    const d = img.dataset.content.split(".").reduce((o, k) => o?.[k], c);
    if (!d?.image) return img.remove();
    img.alt = d.alt || "";
    if (d.taille) [img.width, img.height] = d.taille; // place réservée : rien ne bouge au chargement
    if (d.cadrage) img.style.objectPosition = d.cadrage;
    if (img.getAttribute("src") !== d.image || admin) img.src = file(d.image);
  });

  function img(d) {
    const n = el("img", { alt: d.alt || "", src: file(d.image) });
    if (d.cadrage) n.style.objectPosition = d.cadrage;
    return n;
  }
  const ICONS = {
    instagram: '<rect x="2.5" y="2.5" width="19" height="19" rx="5.5"/><circle cx="12" cy="12" r="4.4"/><circle cx="17.3" cy="6.7" r=".6"/>',
    email: '<rect x="2" y="4.5" width="20" height="15" rx="1.5"/><path d="m2.5 6 9.5 7.5L21.5 6"/>',
    telephone: '<path d="M6.5 2.8 9.7 8 7.4 10.2a14 14 0 0 0 6.4 6.4l2.2-2.3 5.2 3.2-.7 3.7C11 21.800 2.200 13 2.800 3.500z"/>',
    video: '<rect x="2" y="4.500" width="20" height="15" rx="3"/><path d="m10 8.800 5.500 3.200-5.500 3.200z"/>',
    lien: '<path d="M7 17 17.500 6.500M8.500 6h9.500v9.500"/>',
  };
  const fill = {
    menu: (d) => link(el("a", { textContent: d.texte }), d.lien),
    affiches: (d) => el("li", {}, zoomable(el("img", { width: d.taille?.[0] || 4, height: d.taille?.[1] || 5, src: file(d.image), alt: `Affiche : ${d.titre}` }))),
    lieux: (d) => el("li", { className: d.couleur ? "couleur" : "" },
      d.logo ? el("img", { src: file(d.logo), alt: d.titre }) : el("span", { textContent: d.titre })),
    lieuxFond: (d) => img(d),
    ambiances: (d) => el("figure", { className: "room" }, zoomable(img(d)), el("figcaption", { textContent: fr(d.titre) })),
    instruments: (d) => el("li", { className: "duo nb" }, img(d), el("span", { textContent: d.titre })),
    contactListe: (d) => el("li", { textContent: d.texte }),
    liens: (d) => {
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("aria-hidden", "true");
      svg.innerHTML = ICONS[d.type] || ICONS.lien; // dessins fixes ci-dessus, jamais du contenu saisi
      return el("li", {}, link(el("a", {}, svg, el("span", {}, el("small", { textContent: d.titre }), d.texte)), d.lien));
    },
    mentions: (d) => {
      const dd = el("dd");
      fr(d.texte).split(/(https?:\/\/[^\s]+|[^\s@]+@[^\s@]+\.[a-z]+)/i).forEach((p, i) =>
        dd.append(i % 2 ? link(el("a", { textContent: p.replace(/^https?:\/\//, "") }), p) : p));
      const f = document.createDocumentFragment();
      f.append(el("dt", { textContent: fr(d.titre) }), dd);
      return f;
    },
  };
  /* En live : quatre lettres, autant de vidéos qu'on veut.
     La lettre 1 montre les vidéos 1, 5, 9… la lettre 2 les vidéos 2, 6, 10… et ainsi de suite. */
  function letter(i, all) {
    const T = c.textes || {}, listen = T.ecouter || "Écouter", mute = T.couper || "Couper le son";
    const pool = all.map((d, k) => k).filter((k) => k % 4 === i);
    if (!pool.length) pool.push(i % all.length); // moins de quatre vidéos : une lettre en reprend une
    const v = el("video", { muted: true, loop: true, playsInline: true, preload: "none" });
    v.setAttribute("muted", ""); // Safari lit l'attribut pour autoriser la lecture automatique
    const label = el("span", { textContent: listen });
    const b = el("button", { type: "button", className: "strip-play" }, v, el("span", { className: "strip-sound" },
      el("span", { className: "eq" }, el("i"), el("i"), el("i")), label));
    b.setAttribute("aria-pressed", "false");
    const li = el("li", { className: "strip" }, b);
    let at = 0;
    li.show = (n) => {
      at = n % pool.length;
      const d = all[pool[at]];
      li.dataset.edit = `live.${pool[at]}`;
      v.pause();
      v.removeAttribute("src");
      v.poster = file(d.image);
      v.style.objectPosition = d.cadrage || "";
      v.dataset.src = file(d.video);
      v.load();
      li.seen = false;
      b.setAttribute("aria-label", `Écouter JAM : ${d.alt || "concert"}`);
    };
    li.next = () => li.show(at + 1);
    li.many = pool.length > 1;
    li.warm = () => { if (li.many) new Image().src = file(all[pool[(at + 1) % pool.length]].image); }; // l'image suivante est déjà là au moment de changer
    li.sound = (on) => {
      v.muted = !on;
      li.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on);
      label.textContent = on ? mute : listen;
      li.parentNode.classList.toggle("play", !!$(".strip.on"));
    };
    li.start = () => {
      if (!v.getAttribute("src")) { v.preload = "auto"; v.src = v.dataset.src; }
      li.seen = true;
      li.warm();
      return v.play();
    };
    b.addEventListener("click", () => {
      const on = v.muted || v.paused;
      $$(".strip").forEach((s) => s !== li && s.sound(false));
      li.sound(on);
      if (!on) return;
      if (v.getAttribute("src")) v.currentTime = 0; // on écoute depuis le début
      li.start().catch(() => li.sound(false));
    });
    if (li.many) li.append(el("button", { type: "button", className: "strip-next", textContent: T.suivante || "Suivante", onclick: () => { li.next(); li.start().catch(() => {}); } }));
    li.show(0);
    return li;
  }
  if ($("#strips") && c.live?.length) $("#strips").append(...[0, 1, 2, 3].map((i) => letter(i, c.live)));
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
  $(".zoom-close")?.addEventListener("click", () => zoom.close());
  zoom?.addEventListener("click", (e) => e.target === zoom && zoom.close());

  $$("[data-list]").forEach((box) => {
    const key = box.dataset.list;
    box.append(...(c[key] || []).map((d, i) => {
      const n = fill[key](d);
      if (n.dataset) n.dataset.edit = `${key}.${i}`;
      return n;
    }));
  });
  $$('.nav nav a[href^="#"]').forEach((a) => { if (a.hash && !document.getElementById(a.hash.slice(1))) a.remove(); }); // rubrique masquée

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
  if ($("#reels")) for (let i = 0; i < all.length; i += per)
    $("#reels").append(el("div", { className: "reel" },
      ...all.slice(i, i + per).map((d, k) => {
        const b = zoomable(img(d), `duo ${d.filtre || ""} ${d.format || "large"}`);
        b.dataset.edit = `photos.${i + k}`;
        return b;
      })));

  /* ---------- Tarifs ---------- */
  const T = c.tarifs;
  if (T?.formules?.length && $("#quote")) {
    if (!T.materiel?.length) { T.materiel = [{ titre: "", prix: 0 }]; $("#q-materiel").parentNode.hidden = true; }
    const hours = T.heures?.length ? T.heures : [1, 2, 3, 4], L = T.lignes || {};
    const euro = (n) => `${n.toLocaleString("fr-FR")} €`;
    const opt = (name, value, title, price, detail, checked) => {
      const b = el("b", {}, title);
      if (price) b.append(el("em", { textContent: price }));
      const l = el("label", {}, el("input", { type: "radio", name, value, checked }), b);
      if (detail) l.append(detail);
      return l;
    };
    $("#q-formules").append(...T.formules.map((f, i) => opt("f", i, f.titre, `${euro(f.prixHeure)}/h`, f.detail, !i)));
    $("#q-heures").append(...hours.map((n, i) => opt("h", n, `${String(n).replace(".", ",")} h`, "", "", i === Math.min(1, hours.length - 1))));
    $("#q-materiel").append(...T.materiel.map((m, i) => opt("m", i, m.titre, m.prix ? `+ ${euro(m.prix)}` : euro(0), m.detail, !i)));
    const form = $("#quote");
    const sum = () => {
      const f = T.formules[form.elements.f.value], h = +form.elements.h.value, m = T.materiel[form.elements.m.value];
      $("#q-total").textContent = euro(f.prixHeure * h + m.prix);
      const line = (a, b) => [el("dt", { textContent: a }), el("dd", { textContent: b })];
      $("#q-lines").replaceChildren(
        ...line(`${L.concert || "Concert"} ${f.titre.toLowerCase()}, ${String(h).replace(".", ",")} h`, euro(f.prixHeure * h)),
        ...(m.titre ? line(m.prix ? L.transport : L.surPlace, euro(m.prix)) : []));
    };
    form.addEventListener("change", sum);
    form.addEventListener("submit", (e) => e.preventDefault());
    sum();
  }

  /* Vidéos : une seule tourne à la fois, pour rester fluide. Celle que la souris survole, sinon chaque lettre à son tour. */
  const strips = $$(".strip");
  if (strips.length) {
    const auto = !matchMedia("(prefers-reduced-motion: reduce)").matches && !navigator.connection?.saveData;
    const vid = (s) => $("video", s);
    let seen = false, over = false, now = 0, timer, soon;
    const play = (i) => {
      now = i;
      strips.forEach((s, j) => j !== i && !s.classList.contains("on") && vid(s).pause());
      if (auto && seen) strips[i].start().catch(() => {}); // lecture refusée (économie d'énergie) : l'image reste, le clic marche
    };
    const turn = () => {
      clearInterval(timer);
      clearTimeout(soon);
      if (!seen || !auto) return;
      timer = setInterval(() => {
        if (over || $(".strip.on") || document.hidden) return;
        const s = strips[(now + 1) % strips.length];
        if (s.many && s.seen) s.next(); // déjà montrée : la lettre passe au concert suivant
        play((now + 1) % strips.length);
        soon = setTimeout(() => { // la lettre d'après se prépare
          const n = strips[(now + 1) % strips.length], v = vid(n);
          if (seen && !(n.many && n.seen) && !v.getAttribute("src")) { v.preload = "auto"; v.src = v.dataset.src; }
        }, 2500);
      }, 6000);
    };
    strips.forEach((s, i) => {
      s.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { over = true; play(i); } });
      s.addEventListener("pointerleave", () => { over = false; });
      s.addEventListener("click", () => { if (s.classList.contains("on") || over) play(i); });
    });
    new IntersectionObserver((list) => {
      seen = list.at(-1).isIntersecting; // plusieurs signaux d'un coup : seul le dernier est vrai
      if (seen) play(now);
      else strips.forEach((s) => { vid(s).pause(); s.sound(false); });
      turn();
    }, { threshold: 0.3 }).observe($(".strips"));
  }

  /* Liens du menu : glissement doux, seulement au clic */
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  $$('a[href^="#"]').forEach((a) => a.addEventListener("click", (e) => {
    e.preventDefault();
    const to = a.hash && document.getElementById(a.hash.slice(1));
    if (!to) return;
    to.scrollIntoView({ behavior: calm || Math.abs(to.getBoundingClientRect().top) > innerHeight * 3 ? "auto" : "smooth" });
  }));

  /* ---------- Mouvement ----------
     Les rubriques se figent en CSS (sticky). Ici on ne déplace que des calques, jamais la mise en page. */
  if (typeof gsap === "undefined" || calm) return admin?.pret?.(window);
  document.documentElement.classList.add("motion");
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
  const clamp = gsap.utils.clamp;
  const bar = () => $(".nav").offsetHeight; // la bande de menu couvre le haut de l'écran
  const across = (trigger, extra) => ({ trigger, start: () => `top ${bar()}`, end: "bottom bottom", scrub: 0.25, invalidateOnRefresh: true, ...extra });

  /* Affiches : elles défilent de côté devant le titre */
  if ($(".affiches")) gsap.matchMedia().add("(min-width: 901px)", () => {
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
  const band = $(".band"), ring = $(".slices"), people = ring ? $$("li", ring) : [], name = $(".stage-name");
  if (people.length) {
    const looks = [["black", "white"], ["red", "white"], ["white", "black"], ["yellow", "black"]];
    const step = 360 / people.length, big = Math.max(1, people.length / 9); // plus de monde : manège plus large
    $(".stage").style.setProperty("--k", big);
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
    const depth = () => -parseFloat(getComputedStyle(people[0]).width) * (innerWidth <= innerHeight ? 1.5 : 2.05) * big;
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
    const lean = [-6, 5, 4, -5], n = rooms.length;
    $(".scenes").style.setProperty("--q", Math.min(1, 4 / n));
    $(".adapt").style.height = `${120 + n * 50}svh`;
    rooms.forEach((r, i) => {
      const t = n > 1 ? i / (n - 1) : 0.5;
      const at = { xl: n > 1 ? 17 + 66 * t : 50, yl: n > 1 ? (i % 2 ? 72.5 : 27.5) : 50, xp: n > 1 ? (i % 2 ? 66 : 34) : 50, yp: 15 + 70 * t };
      for (const k in at) r.style.setProperty(`--${k}`, `${at[k]}%`);
      r.style.setProperty("--z", n - i);
    });
    // centrage en % : reste juste même si les photos se chargent après
    gsap.set(rooms, { xPercent: -50, yPercent: -50 });
    rooms.forEach((r, i) => tl.fromTo(r,
      { y: () => innerHeight * 1.1, x: () => innerWidth * (i % 2 ? 0.2 : -0.2), rotation: i % 2 ? 32 : -32 },
      { y: 0, x: 0, rotation: lean[i % lean.length], duration: 1 }, 0.25 + i * 0.75));
    tl.to({}, { duration: 0.5 });
  }

  /* En live : les bandes montent l'une après l'autre (écrans larges seulement) */
  if (strips.length) gsap.matchMedia().add("(min-aspect-ratio: 1/1)", () => {
    gsap.fromTo(".strip", { yPercent: (i) => 20 + i * 15 }, { yPercent: 0, ease: "none", scrollTrigger: { trigger: ".live", start: "top 90%", end: () => `top ${bar() + 40}px`, scrub: 0.25, invalidateOnRefresh: true } });
  });

  /* Galerie : le titre traverse l'écran, les bandes glissent en sens inverse */
  if ($(".photos")) gsap.fromTo(".photos .title", { x: () => innerWidth * 0.5 }, { x: 0, ease: "none", scrollTrigger: { trigger: ".photos", start: "top 85%", end: "top 30%", scrub: 0.25, invalidateOnRefresh: true } });
  $$(".reel").forEach((r, i) => {
    const far = () => -(r.scrollWidth - innerWidth * 1.08) * 0.8;
    gsap.fromTo(r, { x: () => (i % 2 ? far() : 0) }, { x: () => (i % 2 ? 0 : far()), ease: "none",
      scrollTrigger: { trigger: "#reels", start: "top bottom", end: "bottom top", scrub: 0.25, invalidateOnRefresh: true } });
  });

  /* Références : les logos s'allument un par un */
  $$(".logos li").forEach((n, i) => n.style.setProperty("--i", i));
  if ($(".logos")) ScrollTrigger.create({ trigger: ".logos", start: "top 80%", once: true, onEnter: () => $(".logos").classList.add("neon") });

  document.fonts?.ready.then(() => { ScrollTrigger.refresh(); admin?.pret?.(window); });
})();
