import * as G from "./github.js";
import * as M from "./media.js";
import { PAGES, RUBRIQUES, LIBRE, FONDS } from "./schema.js?v=2";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (tag, props = {}, ...kids) => {
  const { data, aria, ...p } = props, n = Object.assign(document.createElement(tag), p);
  for (const k in data) n.dataset[k] = data[k];
  for (const k in aria) n.setAttribute(`aria-${k}`, aria[k]);
  n.append(...kids.filter((k) => k !== null && k !== undefined && k !== false));
  return n;
};
const bouton = (textContent, onclick, className = "") => el("button", { type: "button", textContent, onclick, className });
const DESSINS = { haut: "M12 19V5m-6 6 6-6 6 6", bas: "M12 5v14m-6-6 6 6 6-6", poubelle: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13", oeil: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6", cache: "M3 3l18 18M10 5.200C17 4 22 12 22 12s-1.300 2.300-3.600 4.300M6.500 7C3.700 9 2 12 2 12s4 7 10 7c1.600 0 3-.4 4.200-1" };
function icone(nom, titre, onclick) {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  s.setAttribute("viewBox", "0 0 24 24"); p.setAttribute("d", DESSINS[nom]); s.append(p);
  return el("button", { type: "button", className: "petit", title: titre, onclick, aria: { label: titre } }, s);
}
const copie = (o) => JSON.parse(JSON.stringify(o));
const lire = (o, c) => c.split(".").reduce((x, k) => x?.[k], o);
function ecrire(o, c, v) {
  const k = c.split("."), z = k.pop();
  const x = k.reduce((y, q) => (y[q] ??= {}), o);
  if (v === undefined) delete x[z]; else x[z] = v;
}
const fr = (s) => String(s ?? "").replace(/ ([?!:;€»])/g, " $1").replace(/« /g, "« ");

/* ---------- État ---------- */
const S = { contenu: null, depart: "", version: null, fichiers: new Map(), passe: [], ouvert: null, element: null };
const adresses = new Map();
const fichier = (p) => {
  const b = S.fichiers.get(p);
  if (!b) return /^(img|video)\//.test(p) ? new URL(`../${p}`, location.href).href : p;
  if (!adresses.has(p)) adresses.set(p, URL.createObjectURL(b));
  return adresses.get(p);
};
const json = (c) => JSON.stringify(c, null, 2) + "\n";
const modifie = () => S.contenu && json(S.contenu) !== json(JSON.parse(S.depart));

/* Brouillon gardé dans ce navigateur : on peut fermer la page et revenir */
const base = new Promise((ok) => {
  const r = indexedDB.open("jam-admin", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("b");
  r.onsuccess = () => ok(r.result);
  r.onerror = () => ok(null);
});
const coffre = async (mode, f) => {
  const d = await base;
  if (!d) return;
  return new Promise((ok) => { const t = d.transaction("b", mode), q = f(t.objectStore("b")); t.oncomplete = () => ok(q?.result); t.onerror = () => ok(); });
};
let minuteur;
const garder = () => {
  clearTimeout(minuteur);
  minuteur = setTimeout(() => {
    const utiles = [...S.fichiers].filter(([p]) => json(S.contenu).includes(JSON.stringify(p)));
    coffre("readwrite", (s) => (modifie() ? s.put({ contenu: copie(S.contenu), fichiers: utiles, depart: S.depart, version: S.version }, "brouillon") : s.delete("brouillon")));
  }, 500);
};

/* Toute modification passe par ici. `quoi` : "texte" et "couleur" se voient sans recharger l'aperçu. */
let dernier = { cle: "", quand: 0 };
function changer(f, quoi = "page", cle = "") {
  const avant = json(S.contenu);
  f(S.contenu);
  if (json(S.contenu) === avant) return;
  // une suite de frappes dans le même champ compte pour une seule annulation
  if (!(cle && cle === dernier.cle && Date.now() - dernier.quand < 1500)) S.passe.push(avant);
  if (S.passe.length > 100) S.passe.shift();
  dernier = { cle, quand: Date.now() };
  garder(); etat(); apercu(quoi);
}
function etat(message) {
  const m = modifie();
  $("#etat").textContent = message || (m ? "Modifications pas encore publiées. Elles sont gardées dans ce navigateur." : "Le site est à jour.");
  $("#publier").disabled = !m;
  $("#annuler").disabled = !S.passe.length;
}
$("#annuler").onclick = () => {
  if (!S.passe.length) return;
  S.contenu = JSON.parse(S.passe.pop());
  dernier = { cle: "", quand: 0 };
  garder(); etat(); apercu("page"); panneau();
};

/* ---------- Aperçu : le vrai site, dans un cadre ---------- */
let cadre = null, attente = null, ecran = "ordi", page = "index.html", relance, numero = 0;
window.JAM_ADMIN = { contenu: () => copie(S.contenu), fichier, pret };
function apercu(quoi) {
  const site = cadre?.contentWindow?.JAM_SITE;
  if (site && quoi === "couleur") site.paint(S.contenu);
  if (site && quoi === "texte") return site.write(S.contenu);
  clearTimeout(relance);
  relance = setTimeout(recharger, quoi === "page" ? 150 : 700);
}
function recharger() {
  attente?.remove();
  const f = attente = el("iframe", { className: "attente", title: "Aperçu du site", src: `../${page}?apercu=${++numero}` });
  f.onload = () => setTimeout(() => f === attente && pret(f.contentWindow), 3000); // si le site ne répond pas, on montre quand même
  $("#cadre").append(f);
  mesurer();
}
function mesurer() {
  const b = $("#cadre"), w = ecran === "tel" ? 390 : 1360, h = b.clientHeight, z = Math.min(1, b.clientWidth / w, ecran === "tel" ? h / 780 : 1);
  if (!z) return;
  $$("iframe", b).forEach((f) => Object.assign(f.style, { width: `${w}px`, height: `${h / z}px`, transform: `scale(${z}) translateX(-50%)` }));
}
new ResizeObserver(mesurer).observe($("#cadre"));
function pret(w) {
  if (!attente || attente.contentWindow !== w) return;
  const d = w.document, avant = cadre?.contentWindow;
  d.head.append(el("style", { textContent: "[data-edit]:hover,[data-text]:hover,[data-content]:hover{outline:4px dashed #2457ff!important;outline-offset:-4px;cursor:pointer}html.libre-clic *{outline:0!important}" }));
  d.documentElement.classList.toggle("libre-clic", !$("#clic").checked);
  d.addEventListener("click", (e) => {
    const a = e.target.closest("a");
    if ($("#clic").checked) {
      e.preventDefault(); e.stopPropagation();
      trouver(e.target);
    } else if (a && !a.hash) e.preventDefault(); // on ne quitte pas l'aperçu
  }, true);
  // on garde la position à l'écran
  if (avant && cadre.dataset.page === page) {
    const bar = 80, r = $$("main > *", avant.document).findLast((s) => s.id && s.getBoundingClientRect().top <= bar);
    const ici = r && d.getElementById(r.id);
    if (ici) w.scrollTo({ top: ici.getBoundingClientRect().top + w.scrollY - r.getBoundingClientRect().top, behavior: "instant" });
    else w.scrollTo({ top: avant.scrollY, behavior: "instant" });
  }
  const vieux = cadre;
  cadre = attente; attente = null;
  cadre.dataset.page = page;
  if (S.viser) { montrer(S.viser); S.viser = null; }
  setTimeout(() => { cadre.classList.remove("attente"); vieux?.remove(); }, 60);
}
function montrer(id) {
  const s = cadre?.contentWindow?.document.getElementById(id);
  if (s) cadre.contentWindow.scrollTo({ top: id === "top" ? 0 : s.getBoundingClientRect().top + cadre.contentWindow.scrollY - 60, behavior: "instant" });
}
function trouver(n) {
  const texte = n.closest("[data-text]")?.dataset.text, edit = n.closest("[data-edit]")?.dataset.edit, contenu = n.closest("[data-content]")?.dataset.content;
  const toutes = [...Object.entries(PAGES), ...Object.entries(RUBRIQUES)];
  if (texte) {
    const cle = `textes.${texte}`, p = toutes.find(([, d]) => [...(d.champs || []), ...(d.suite || [])].some((c) => c.cle === cle));
    if (p) return ouvrir(p[0], null, cle);
  }
  if (edit) {
    const i = +edit.split(".").pop(), liste = edit.slice(0, edit.lastIndexOf("."));
    const p = toutes.find(([, d]) => d.listes?.some((l) => l.cle === liste));
    if (p) return ouvrir(p[0], `${liste}.${i}`);
    if (S.contenu.rubriques.some((r) => r.id === liste)) return ouvrir(liste, `medias.${i}`);
  }
  if (contenu) { const p = toutes.find(([, d]) => d.champs?.some((c) => c.cle === contenu)); if (p) return ouvrir(p[0], null, contenu); }
  const s = n.closest("section[id]")?.id;
  if (s) ouvrir(s);
}
$$("[data-ecran]").forEach((b) => b.onclick = () => {
  ecran = b.dataset.ecran;
  $$("[data-ecran]").forEach((x) => x.setAttribute("aria-pressed", x === b));
  mesurer(); recharger();
});
$("#clic").onchange = () => cadre?.contentWindow.document.documentElement.classList.toggle("libre-clic", !$("#clic").checked);
$("#voir").onclick = () => { $("#voir").textContent = document.body.classList.toggle("voit") ? "Modifier" : "Aperçu"; mesurer(); };

/* ---------- Panneau de gauche ---------- */
function ouvrir(id, element = null, champ = null) {
  const change = S.ouvert !== id;
  S.ouvert = id; S.element = element;
  const p = PAGES[id]?.page || "index.html";
  if (p !== page) { page = p; if (RUBRIQUES[id] || rubrique(id)) S.viser = id; recharger(); }
  else if (change && id && !element && !champ) montrer(id);
  document.body.classList.remove("voit"); $("#voir").textContent = "Aperçu";
  panneau(true);
  const n = champ ? $(`[data-champ="${champ}"]`) : element && $(`[data-element="${element}"]`);
  if (n) { n.scrollIntoView({ block: "center" }); if (champ) $("input, textarea, button", n)?.focus(); }
}
const rubrique = (id) => S.contenu.rubriques.find((r) => r.id === id);
const nomRubrique = (r) => (r.libre ? r.titre || "Rubrique sans titre" : RUBRIQUES[r.id]?.nom || r.id);
function panneau(haut) {
  const p = $("#panneau"), y = p.scrollTop;
  p.replaceChildren(...(S.ouvert ? editeur() : sommaire()));
  p.scrollTop = haut ? 0 : y;
}
function sommaire() {
  const lien = (id, nom) => el("li", {}, el("div", { className: "ligne" }, el("button", { type: "button", className: "ouvre", onclick: () => ouvrir(id) }, el("span", { textContent: nom }))));
  const rubs = S.contenu.rubriques, ul = el("ul", { className: "liste" });
  rubs.forEach((r, i) => ul.append(deplacable(el("li", { className: r.visible ? "" : "masque" }, el("div", { className: "ligne" },
    el("button", { type: "button", className: "ouvre", onclick: () => ouvrir(r.id) }, el("span", { textContent: nomRubrique(r) })),
    icone(r.visible ? "oeil" : "cache", r.visible ? "Masquer cette rubrique" : "Afficher cette rubrique", () => { changer(() => { r.visible = !r.visible; }); panneau(); }),
    ...fleches(() => S.contenu.rubriques, i))), "rubriques", i, () => S.contenu.rubriques)));
  return [
    el("h1", { textContent: "Modifier le site" }),
    el("p", { className: "aide", textContent: "Clique sur un élément du site, à droite, ou choisis une partie ici. Rien n'est visible du public tant que tu n'as pas cliqué sur Publier." }),
    el("ul", { className: "liste" }, lien("top", PAGES.top.nom), lien("menu", PAGES.menu.nom), lien("couleurs", PAGES.couleurs.nom), lien("general", PAGES.general.nom), lien("mentions", PAGES.mentions.nom)),
    el("h2", { textContent: "Rubriques" }),
    el("p", { className: "aide", textContent: "Glisse-les pour changer leur ordre. L'œil masque une rubrique sans l'effacer." }),
    ul,
    el("div", { className: "boutons" }, bouton("Ajouter une rubrique", () => {
      const id = `rubrique-${Date.now().toString(36)}`, a = S.contenu.rubriques, j = a.findIndex((r) => r.id === "tarifs");
      S.viser = id;
      changer((c) => c.rubriques.splice(j < 0 ? a.length : j, 0, { id, libre: true, visible: true, fond: "noir", titre: "Nouvelle rubrique", texte: "", bouton: "", lien: "#contact", medias: [] }));
      ouvrir(id);
    }, "fort")),
    el("h2", { textContent: "Outils" }),
    el("div", { className: "boutons" }, bouton("Anciennes versions", versions), bouton("Aide", aide), bouton("Accès", acces),
      modifie() && bouton("Abandonner mes modifications", () => demander("Abandonner toutes les modifications non publiées ?", "Le contenu revient à ce qui est en ligne.", "Abandonner", () => {
        changer(() => { S.contenu = JSON.parse(S.depart); }); panneau(); }), "danger")),
  ];
}
function editeur() {
  const r = rubrique(S.ouvert), d = PAGES[S.ouvert] || RUBRIQUES[S.ouvert] || (r?.libre && LIBRE);
  if (!d) { S.ouvert = null; return sommaire(); }
  const o = () => (r?.libre ? rubrique(S.ouvert) : S.contenu);
  const n = [bouton("← Toutes les parties", () => ouvrir(null)), el("h1", { textContent: r ? nomRubrique(r) : d.nom })];
  if (r && !r.visible) n.push(el("div", { className: "note" }, "Cette rubrique est masquée. ", bouton("L'afficher", () => { changer(() => { r.visible = true; }); panneau(); })));
  if (d.note) n.push(el("p", { className: "aide", textContent: d.note }));
  n.push(...(d.champs || []).map((c) => champ(c, o)));
  (d.listes || []).forEach((l) => n.push(...liste(l, o)));
  n.push(...(d.suite || []).map((c) => champ(c, o)));
  if (r && !["musiciens", "lieux"].includes(r.id)) n.push(el("div", { className: "champ" }, el("span", { className: "nom", textContent: "Couleur de fond" }),
    el("div", { className: "fonds" }, ...FONDS.filter(([v]) => v || !r.libre).map(([v, nom]) => {
      const b = bouton("", () => { changer(() => { rubrique(S.ouvert).fond = v; }); panneau(); });
      b.setAttribute("aria-pressed", (r.fond || "") === v);
      if (v) b.append(el("i", { style: `background:${S.contenu.couleurs[v]}` }));
      b.append(nom);
      return b;
    }))));
  if (r?.libre) n.push(bouton("Supprimer cette rubrique", () => demander(`Supprimer « ${nomRubrique(r)} » ?`, "Tu pourras revenir en arrière avec Annuler.", "Supprimer", () => {
    changer((c) => { c.rubriques = c.rubriques.filter((x) => x.id !== r.id); c.menu = c.menu.filter((m) => m.lien !== `#${r.id}`); }); ouvrir(null); }), "danger"));
  return n;
}

/* Ordre : flèches et glisser-déposer */
function bouger(a, de, vers) { a.splice(vers, 0, a.splice(de, 1)[0]); }
function fleches(a, i) {
  const va = (v) => { changer(() => bouger(a(), i, v)); S.element = null; panneau(); };
  const h = icone("haut", "Monter", () => va(i - 1)), b = icone("bas", "Descendre", () => va(i + 1));
  h.disabled = i === 0; b.disabled = i === a().length - 1;
  return [h, b];
}
let prise = null;
function deplacable(li, groupe, i, a) {
  const l = $(".ligne", li);
  l.draggable = true;
  l.ondragstart = (e) => { prise = { groupe, i }; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", ""); li.classList.add("glisse"); };
  l.ondragend = () => { li.classList.remove("glisse"); prise = null; };
  li.ondragover = (e) => { if (prise?.groupe === groupe) { e.preventDefault(); li.classList.add("vise"); } };
  li.ondragleave = () => li.classList.remove("vise");
  li.ondrop = (e) => {
    if (prise?.groupe !== groupe) return;
    e.preventDefault();
    const de = prise.i;
    if (de !== i) changer(() => bouger(a(), de, de < i ? i - 1 : i));
    S.element = null; panneau();
  };
  return li;
}

function liste(l, o) {
  const a = () => lire(o(), l.cle) || [];
  const ul = el("ul", { className: "liste" });
  a().forEach((x, i) => {
    const id = `${l.cle}.${i}`, deplie = S.element === id, it = () => a()[i];
    const nom = (l.titre && x[l.titre]) || `${l.nom} ${i + 1}`;
    const li = el("li", { data: { element: id } }, el("div", { className: "ligne" },
      el("button", { type: "button", className: "ouvre", aria: { expanded: deplie }, onclick: () => { S.element = deplie ? null : id; panneau(); } },
        l.image && x[l.image] && el("img", { src: fichier(x[l.image]), alt: "", className: l.logo ? "logo" : "", loading: "lazy" }), el("span", { textContent: nom })),
      ...fleches(a, i),
      icone("poubelle", `Retirer ${nom}`, () => { changer(() => a().splice(i, 1)); S.element = null; panneau(); })));
    if (deplie) li.append(el("div", { className: "detail" }, ...l.champs.map((c) => champ(c, it, `${id}.`))));
    ul.append(deplacable(li, l.cle, i, a));
  });
  const ajouter = (x) => changer(() => { if (!lire(o(), l.cle)) ecrire(o(), l.cle, []); a().push(x); });
  const fin = () => { S.element = `${l.cle}.${a().length - 1}`; panneau(); $(`[data-element="${S.element}"]`)?.scrollIntoView({ block: "center" }); };
  let pied;
  if (l.video) pied = el("div", { className: "boutons" }, choisir("Ajouter une vidéo", "video/*", (f) => monter(f[0], true, (v) => { ajouter({ ...l.vide, ...v }); fin(); }), false, "fort"),
    bouton("Médiathèque", () => mediatheque("video", (p) => { ajouter({ ...l.vide, video: p.replace(/\.(webp|jpg)$/, ".mp4"), image: p }); fin(); })));
  else if (l.image && !l.logo) {
    const recevoir = (f) => images(f, {}, (r) => { r.forEach((m) => ajouter({ ...l.vide, image: m.chemin, ...(l.taille && { taille: m.taille }) })); fin(); });
    pied = el("div", { className: "depot" }, el("div", { className: "boutons", style: "justify-content:center" }, choisir(`Ajouter ${l.un}`, "image/*", recevoir, true, "fort"),
      l.mixte && choisir("Ajouter une vidéo", "video/*", (f) => monter(f[0], false, (v) => { ajouter({ ...l.vide, ...v }); fin(); })),
      bouton("Médiathèque", () => mediatheque("img", (p) => { ajouter({ ...l.vide, image: p }); fin(); if (l.taille) mesurerImage(p, a().length - 1, a); }))), el("small", { className: "aide", textContent: "Ou glisse des images ici." }));
    pied.ondragover = (e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); pied.classList.add("dessus"); } };
    pied.ondragleave = () => pied.classList.remove("dessus");
    pied.ondrop = (e) => { e.preventDefault(); pied.classList.remove("dessus"); const f = [...e.dataTransfer.files].filter((x) => x.type.startsWith("image/")); if (f.length) recevoir(f); };
  } else pied = el("div", { className: "boutons" }, bouton(`Ajouter ${l.un}`, () => { ajouter(copie(l.vide)); fin(); }, "fort"));
  return [el("h2", { textContent: l.nom }), l.aide && el("p", { className: "aide", textContent: l.aide }), ul, pied].filter(Boolean);
}
async function mesurerImage(p, i, a) {
  const g = new Image();
  g.src = fichier(p);
  await g.decode().catch(() => {});
  if (g.naturalWidth) changer(() => { a()[i].taille = [g.naturalWidth, g.naturalHeight]; });
}

/* ---------- Champs ---------- */
let compteur = 0;
function champ(c, o, prefixe = "") {
  const id = `c${++compteur}`, val = c.cle && lire(o(), c.cle), cle = prefixe + c.cle;
  // un texte écrit tel quel dans la page se met à jour sans recharger l'aperçu
  const quoi = () => (cle.startsWith("textes.") && cadre?.contentDocument?.querySelector(`[data-text="${cle.slice(7)}"]`) ? "texte" : "saisie");
  const poser = (v, q = quoi()) => changer(() => ecrire(o(), c.cle, v), q, cle);
  const boite = (...k) => el("div", { className: "champ", data: { champ: cle } }, el("label", { htmlFor: id, textContent: c.nom }), ...k, c.aide && el("small", { textContent: c.aide }));
  const groupe = (...k) => el("div", { className: "champ", data: { champ: cle } }, el("span", { className: "nom", textContent: c.nom }), ...k, c.aide && el("small", { textContent: c.aide }));
  switch (c.type) {
    case "texte": return boite(el("input", { id, value: val ?? "", oninput: (e) => poser(e.target.value) }));
    case "long": return boite(el("textarea", { id, value: val ?? "", oninput: (e) => poser(e.target.value) }));
    case "nombre": return boite(el("input", { id, type: "number", min: 0, step: 1, value: val ?? 0, oninput: (e) => e.target.value !== "" && poser(Math.max(0, +e.target.value)) }));
    case "heures": return boite(el("input", { id, value: (val || []).map((n) => String(n).replace(".", ",")).join(", "), onchange: (e) => {
      const n = e.target.value.replace(/(\d),5(?!\d)/g, "$1.5").split(/[^\d.]+/).map(Number).filter((x) => x > 0 && x <= 24); // « 1,5 » : une heure et demie
      if (n.length) poser([...new Set(n)]);
      panneau();
    } }));
    case "choix": return boite(el("select", { id, onchange: (e) => poser(e.target.value, "page") }, ...c.options.map(([v, n]) => el("option", { value: v, textContent: n, selected: (val ?? "") === v }))));
    case "oui": return el("div", { className: "champ" }, el("label", { className: "case" }, el("input", { type: "checkbox", checked: !!val, onchange: (e) => poser(e.target.checked || undefined, "page") }), c.nom), c.aide && el("small", { textContent: c.aide }));
    case "couleur": return boite(el("div", { className: "couleur" }, el("input", { id, type: "color", value: val, oninput: (e) => { poser(e.target.value, "couleur"); e.target.nextSibling.value = e.target.value; } }),
      el("input", { value: val, aria: { label: `Code de la couleur ${c.nom}` }, onchange: (e) => { const v = e.target.value.trim().toLowerCase(); if (/^#[0-9a-f]{6}$/.test(v)) poser(v, "couleur"); panneau(); } })));
    case "cible": {
      const cibles = [["#top", "Haut de la page"], ...S.contenu.rubriques.map((r) => [`#${r.id}`, nomRubrique(r)])], ailleurs = val && !cibles.some(([v]) => v === val);
      return boite(el("select", { id, onchange: (e) => { poser(e.target.value === "?" ? "https://" : e.target.value, "page"); panneau(); } },
        ...cibles.map(([v, n]) => el("option", { value: v, textContent: n, selected: v === val })), el("option", { value: "?", textContent: "Une autre adresse", selected: !!ailleurs })),
        ailleurs && el("input", { value: val, aria: { label: "Adresse" }, oninput: (e) => poser(e.target.value.trim()) }));
    }
    case "video": return groupe(...champVideo(o, c.vertical, c.cadrage));
    case "media": return groupe(...(o().video ? champVideo(o, false) : champImage({ ...c, cle: "image", direct: true }, o)));
    case "image": return groupe(...champImage(c, o));
  }
}
/* Une image est soit un objet { image, alt, cadrage… }, soit une adresse directe. Dans une liste, l'objet est l'élément lui-même. */
function champImage(c, o) {
  const v = lire(o(), c.cle), objet = !c.direct && v && typeof v === "object", src = objet ? v.image : v;
  const porteur = () => (objet ? lire(o(), c.cle) : o()), clef = objet ? "image" : c.cle;
  const mettre = (p, taille) => {
    changer(() => {
      const x = porteur();
      x[clef] = p;
      delete x.cadrage;
      if (c.taille) { if (taille) x.taille = taille; else delete x.taille; }
    });
    panneau();
    if (c.taille && !taille) { const g = new Image(); g.onload = () => changer(() => { porteur().taille = [g.naturalWidth, g.naturalHeight]; }); g.src = fichier(p); }
  };
  const n = [];
  if (src) {
    n.push(...apercuImage(src, porteur, c.cadrage));
  }
  n.push(el("div", { className: "boutons" }, choisir(src ? "Remplacer" : "Choisir une image", "image/*", (f) => images(f, c, ([m]) => mettre(m.chemin, m.taille))),
    bouton("Médiathèque", () => mediatheque("img", (p) => mettre(p))), c.facultatif && src && bouton("Retirer", () => { changer(() => ecrire(o(), c.cle, undefined)); panneau(); }, "danger")));
  if (objet && !c.sansAlt) n.push(champ({ type: "texte", cle: "alt", nom: "Ce qu'on voit sur l'image", aide: "Pour Google et les personnes malvoyantes. N'apparaît pas sur le site." }, () => lire(o(), c.cle), `${c.cle}.`));
  return n;
}
/* Image avec, si besoin, le point à garder visible */
function apercuImage(src, porteur, cadrage) {
  const im = el("img", { src: fichier(src), alt: "" }), cadre = el("div", { className: "visuel" + (cadrage ? " cible" : "") }, im);
  if (!cadrage) return [cadre];
  const pt = el("span", { className: "point" }), place = () => { const [x, y] = (porteur().cadrage || "50% 50%").split(" "); pt.style.left = x; pt.style.top = y; };
  place(); cadre.append(pt);
  cadre.onclick = (e) => {
    const b = im.getBoundingClientRect(), q = (a, d) => `${Math.round(Math.min(1, Math.max(0, a / d)) * 100)}%`;
    changer(() => { porteur().cadrage = `${q(e.clientX - b.left, b.width)} ${q(e.clientY - b.top, b.height)}`; }, "saisie");
    place();
  };
  return [cadre, el("small", { textContent: "Clique sur ce qui doit toujours rester visible, un visage par exemple." })];
}
function champVideo(o, vertical, cadrage) {
  const x = o(), mettre = (v) => { changer(() => { Object.assign(o(), v); delete o().cadrage; }); panneau(); };
  return [x.video && el("div", { className: "visuel" }, el("video", { src: fichier(x.video), poster: fichier(x.image || ""), controls: true, playsInline: true, preload: "none" })),
    el("div", { className: "boutons" }, choisir("Remplacer", "video/*", (f) => monter(f[0], vertical, mettre)),
      bouton("Médiathèque", () => mediatheque("video", (p) => mettre({ video: p.replace(/\.(webp|jpg)$/, ".mp4"), image: p })))), ...(cadrage && x.image ? apercuImage(x.image, o, true) : [])].filter(Boolean);
}
function choisir(nom, accept, f, multiple = false, classe = "") {
  const i = el("input", { type: "file", accept, multiple, hidden: true, onchange: () => { if (i.files.length) f([...i.files]); i.value = ""; } });
  return el("span", {}, bouton(nom, () => i.click(), classe), i);
}
async function images(fichiers, options, suite) {
  etat(`Préparation de ${fichiers.length > 1 ? `${fichiers.length} images` : "l'image"}`);
  const r = [];
  try {
    for (const f of fichiers) { const m = await M.image(f, options); S.fichiers.set(m.chemin, m.blob); r.push(m); }
  } catch (e) { alerte("Cette image ne passe pas", e.message); }
  etat();
  if (r.length) suite(r);
}

/* ---------- Boîtes de dialogue ---------- */
const boite = $("#boite");
let aFermer = null;
function dialogue(...k) {
  boite.className = "";
  boite.replaceChildren(...k.filter(Boolean));
  if (!boite.open) boite.showModal();
}
const fermer = () => boite.close();
boite.addEventListener("close", () => { aFermer?.(); aFermer = null; });
const alerte = (titre, texte) => dialogue(el("h2", { textContent: titre }), el("p", { textContent: texte }), el("div", { className: "fin" }, bouton("D'accord", fermer, "fort")));
const demander = (titre, texte, oui, f) => dialogue(el("h2", { textContent: titre }), el("p", { textContent: texte }), el("div", { className: "fin" }, bouton("Non, garder", fermer), bouton(oui, () => { fermer(); f(); }, "danger")));

async function mediatheque(dossier, suite) {
  const grille = el("div", { className: "media" }), info = el("p", { textContent: "Chargement" });
  dialogue(el("h2", { textContent: dossier === "img" ? "Images déjà envoyées" : "Vidéos déjà envoyées" }), info, grille, el("div", { className: "fin" }, bouton("Fermer", fermer)));
  boite.className = "large";
  let tous;
  try { tous = G.cle.lire() ? await G.mediatheque() : [...new Set(json(S.contenu).match(/(img|video)\/[^"?]+/g))]; }
  catch (e) { info.textContent = e.message; return; }
  tous = [...new Set([...S.fichiers.keys(), ...tous])];
  const images = dossier === "img" ? tous.filter((p) => p.startsWith("img/")) : tous.filter((p) => /^video\/.*\.(webp|jpg)$/.test(p) && tous.includes(p.replace(/\.\w+$/, ".mp4")));
  info.hidden = images.length > 0;
  info.textContent = "Il n'y a encore rien ici.";
  grille.append(...images.map((p) => el("button", { type: "button", title: p.split("/").pop(), onclick: () => { fermer(); suite(p); } }, el("img", { src: fichier(p), alt: p.split("/").pop(), loading: "lazy" }))));
}

/* Montage d'une vidéo : passage, cadrage, sens, son */
function monter(f, vertical, suite) {
  const src = URL.createObjectURL(f), v = el("video", { src, muted: true, playsInline: true, preload: "auto" });
  const r = { debut: 0, duree: 10, zoom: 1, x: 0.5, y: 0.5, tour: 0, son: true, vertical };
  const c = el("canvas"), info = el("p", { className: "aide", textContent: "Ouverture de la vidéo" });
  let vivant = true, occupe = false;
  aFermer = () => { vivant = false; v.pause(); URL.revokeObjectURL(src); };
  const glissiere = (nom, min, max, pas, val, f) => {
    const sortie = el("output"), i = el("input", { type: "range", min, max, step: pas, value: val, oninput: () => { sortie.textContent = f(+i.value); } });
    const n = el("label", { className: "champ" }, el("span", { className: "nom" }, nom, " ", sortie), i);
    n.regler = () => { sortie.textContent = f(+i.value); };
    n.entree = i;
    return n;
  };
  const sec = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const aller = () => { v.currentTime = r.debut; };
  const debut = glissiere("Début du passage", 0, 1, 0.1, 0, (x) => { r.debut = x; aller(); return sec(x); });
  const duree = glissiere("Durée", 3, vertical ? 20 : 60, 1, 10, (x) => { r.duree = Math.min(x, v.duration || x); return `${Math.round(r.duree)} s`; });
  const zoom = glissiere("Zoom", 1, 3, 0.02, 1, (x) => { r.zoom = x; return `${Math.round(x * 100)} %`; });
  const tourner = bouton("Tourner", () => { r.tour = (r.tour + 90) % 360; taille(); });
  const son = el("input", { type: "checkbox", checked: true, onchange: () => { r.son = son.checked; } });
  const ecouter = bouton("Écouter", () => { v.muted = !v.muted; ecouter.textContent = v.muted ? "Écouter" : "Couper le son"; });
  const barre = el("progress", { max: 1, value: 0, hidden: true });
  const ok = bouton("Utiliser ce passage", async () => {
    occupe = true; ok.disabled = true; barre.hidden = false; v.muted = true; v.pause();
    info.className = "aide"; info.textContent = "Préparation de la vidéo. Laisse cette page ouverte.";
    try {
      const m = await M.video(f, v, { ...r, duree: Math.min(r.duree, v.duration - r.debut) }, (p) => { barre.value = p; });
      S.fichiers.set(m.chemin, m.blob); S.fichiers.set(m.affiche, m.blobAffiche);
      if (!vivant) return; // boîte fermée entre-temps
      fermer();
      suite({ video: m.chemin, image: m.affiche });
      if (m.sansSon) alerte("Vidéo ajoutée sans le son", "Ce navigateur n'a pas pu garder le son. Réessaie avec Chrome, sur un ordinateur.");
    } catch (e) {
      occupe = false; ok.disabled = false; barre.hidden = true; info.className = "erreur";
      info.textContent = /^(Ce|Cette) /.test(e.message) ? e.message : "La préparation de la vidéo a échoué. Essaie avec Chrome, ou exporte d'abord la vidéo en MP4.";
      console.error(e);
      if (vivant) v.play().catch(() => {});
    }
  }, "fort");
  ok.disabled = true;
  dialogue(el("h2", { textContent: "Choisir le passage et le cadrage" }), info,
    el("div", { className: "montage" }, c, el("div", { className: "reglages" }, debut, duree, zoom, el("p", { className: "aide", textContent: "Glisse l'image avec la souris ou le doigt pour la déplacer dans le cadre." }),
      el("div", { className: "boutons" }, ecouter, tourner), el("label", { className: "case" }, son, "Garder le son"), barre)),
    el("div", { className: "fin" }, bouton("Fermer", fermer), ok));
  boite.className = "large";
  const taille = () => { [c.width, c.height] = M.format(v, r); };
  v.onerror = () => { info.className = "erreur"; info.textContent = "Ce navigateur ne sait pas lire cette vidéo. Ouvre cette page dans Safari ou Chrome sur Mac, ou exporte d'abord la vidéo en MP4 (H.264)."; };
  v.onloadedmetadata = () => {
    if (!v.videoWidth) return v.onerror();
    info.textContent = vertical ? "La vidéo sera affichée en hauteur, sans le son tant qu'on ne clique pas dessus." : "La vidéo sera allégée pour le site.";
    debut.entree.max = Math.max(0, v.duration - 3); duree.entree.max = Math.max(3, Math.min(vertical ? 20 : 60, Math.floor(v.duration)));
    [debut, duree, zoom].forEach((g) => g.regler());
    taille(); ok.disabled = false;
    v.play().catch(() => {});
    const boucle = () => {
      if (!vivant) return;
      if (!occupe) {
        if (v.currentTime > r.debut + r.duree || v.ended) { aller(); v.play().catch(() => {}); }
        M.dessiner(c, v, r);
      }
      requestAnimationFrame(boucle);
    };
    boucle();
  };
  let pris = null;
  c.onpointerdown = (e) => { pris = [e.clientX, e.clientY, r.x, r.y]; c.setPointerCapture(e.pointerId); };
  c.onpointermove = (e) => {
    if (!pris) return;
    const b = c.getBoundingClientRect(), borne = (n) => Math.min(1, Math.max(0, n));
    const [W, H] = r.tour % 180 ? [v.videoHeight, v.videoWidth] : [v.videoWidth, v.videoHeight], k = Math.min(W, H * (c.width / c.height)) / r.zoom / b.width;
    const jx = W - b.width * k, jy = H - b.height * k;
    if (jx > 2) r.x = borne(pris[2] - ((e.clientX - pris[0]) * k) / jx);
    if (jy > 2) r.y = borne(pris[3] - ((e.clientY - pris[1]) * k) / jy);
  };
  c.onpointerup = c.onpointercancel = () => { pris = null; };
}

/* ---------- Publier ---------- */
const hex = (v, d) => (/^#[0-9a-f]{6}$/i.test(v) ? v : d);
/* Les textes sont aussi écrits dans les pages : Google les lit et rien ne clignote au chargement. */
function retoucher(nom, html) {
  const c = S.contenu, d = new DOMParser().parseFromString(html, "text/html");
  const meta = (s, v) => $(s, d)?.setAttribute("content", v);
  $("#couleurs", d).textContent = `:root{--black:${hex(c.couleurs.noir, "#0b0b0b")};--white:${hex(c.couleurs.blanc, "#ffffff")};--red:${hex(c.couleurs.rouge, "#e3170a")};--yellow:${hex(c.couleurs.jaune, "#ffd500")}}`;
  $('link[rel="icon"]', d)?.setAttribute("href", c.general.icone.image);
  $$("[data-text]", d).forEach((n) => { const s = c.textes[n.dataset.text]; if (s !== undefined) { n.textContent = fr(s); n.toggleAttribute("hidden", !s); } });
  $$('[data-content="general.logo"]', d).forEach((n) => { n.setAttribute("src", c.general.logo.image); });
  if (nom === "index.html") {
    const site = new URL("../", location.href).href;
    d.title = c.general.titre;
    meta('meta[name="description"]', c.general.description);
    meta('meta[property="og:title"]', c.general.titre);
    meta('meta[property="og:description"]', c.general.description);
    if (site.startsWith("https:")) meta('meta[property="og:image"]', new URL(c.general.partage.image, site).href);
    meta('meta[name="theme-color"]', hex(c.couleurs.rouge, "#e3170a"));
    $('link[rel="preload"][as="image"]', d)?.setAttribute("href", c.accueil.image);
  }
  return `<!DOCTYPE html>\n${d.documentElement.outerHTML.replace(/\s*<\/body>\s*<\/html>$/, "\n</body>\n</html>")}\n`;
}
function resume() {
  const a = JSON.parse(S.depart), b = S.contenu, noms = new Set();
  const egal = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  for (const [id, d] of [...Object.entries(PAGES), ...Object.entries(RUBRIQUES)]) {
    const cles = [...(d.champs || []), ...(d.listes || []), ...(d.suite || [])].map((c) => c.cle);
    const r = (o) => o.rubriques?.find((x) => x.id === id);
    if (cles.some((k) => !egal(lire(a, k), lire(b, k))) || (RUBRIQUES[id] && !egal(r(a), r(b)))) noms.add(d.nom);
  }
  if (!egal(a.rubriques?.filter((r) => r.libre), b.rubriques.filter((r) => r.libre))) noms.add("Rubriques ajoutées");
  if (!egal(a.rubriques?.map((r) => r.id), b.rubriques.map((r) => r.id))) noms.add("Ordre des rubriques");
  return [...noms];
}
let enCours = false;
async function publier(forcer = false) {
  if (enCours) return;
  if (!G.cle.lire()) return acces("Pour publier, il faut une clé d'accès.");
  enCours = true;
  $("#publier").disabled = true;
  document.body.inert = true;
  const texte = json(S.contenu), noms = resume();
  try {
    const r = await G.publier({ contenu: S.contenu, texteDepart: S.depart, forcer, retoucher, avance: (m) => etat(m),
      fichiers: [...S.fichiers].filter(([p]) => texte.includes(JSON.stringify(p))), message: `Site modifié : ${noms.join(", ") || "contenu"}` });
    S.depart = r.texte; S.version = r.version; S.passe = [];
    garder();
    document.body.inert = false;
    panneau();
    suivre(r.texte);
  } catch (e) {
    document.body.inert = false;
    etat();
    if (e.conflit) dialogue(el("h2", { textContent: "Quelqu'un d'autre a publié entre-temps" }),
      el("p", { textContent: "Le site a changé depuis que tu as commencé. Si tu publies maintenant, ta version remplace la sienne. Elle restera dans les anciennes versions. Si tu regardes la sienne, le bouton Annuler te rendra la tienne." }),
      el("div", { className: "fin" }, bouton("Annuler", fermer), bouton("Voir la sienne", async () => { fermer(); S.passe.push(json(S.contenu)); await demarrer(true); }), bouton("Publier la mienne", () => { fermer(); publier(true); }, "danger")));
    else if (e.code === 401) acces(e.message);
    else alerte("Rien n'a été publié", e.message);
  } finally { enCours = false; document.body.inert = false; $("#publier").disabled = !modifie(); $("#annuler").disabled = !S.passe.length; }
}
$("#publier").onclick = () => publier();
/* GitHub met en général une minute à afficher la nouvelle version */
async function suivre(texte) {
  for (let i = 0; i < 40 && S.depart === texte; i++) {
    if (!modifie()) etat("C'est publié. Le site public se met à jour, il faut environ une minute.");
    await new Promise((ok) => setTimeout(ok, 6000));
    try { if ((await (await fetch(`../content.json?v=${Date.now()}`, { cache: "no-store" })).text()) === texte) { if (!modifie()) etat("C'est en ligne. Tout le monde voit la nouvelle version."); return; } } catch { /* on réessaie */ }
  }
  if (S.depart === texte && !modifie()) etat("C'est enregistré, mais le site public tarde à se mettre à jour. Regarde à nouveau dans quelques minutes.");
}

/* ---------- Outils ---------- */
/* Une ancienne version peut ne pas avoir les réglages ajoutés depuis : on complète avec ceux d'aujourd'hui. */
function completer(c) {
  const b = JSON.parse(S.depart);
  for (const k in b) if (c[k] === undefined) c[k] = b[k];
  for (const k in b.textes) c.textes[k] ??= b.textes[k];
  c.tarifs.heures ??= b.tarifs.heures; c.tarifs.lignes ??= b.tarifs.lignes;
  return c;
}
async function versions() {
  if (!G.cle.lire()) return acces("Pour voir les anciennes versions, il faut une clé d'accès.");
  const ul = el("ul", { className: "liste" }), info = el("p", { textContent: "Chargement" });
  dialogue(el("h2", { textContent: "Anciennes versions" }), el("p", { className: "aide", textContent: "Reprendre une version l'affiche dans l'aperçu. Le site public ne change que si tu publies ensuite." }), info, ul, el("div", { className: "fin" }, bouton("Fermer", fermer)));
  try {
    const h = await G.historique();
    info.hidden = true;
    ul.append(...h.map((x, i) => el("li", {}, el("div", { className: "ligne" }, el("div", { style: "flex:1;padding:.6rem 0" }, el("strong", { textContent: x.date.toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" }) }), el("br"), x.message),
      i ? bouton("Reprendre", async () => {
        try { const c = completer(await G.ancien(x.version)); fermer(); changer(() => { S.contenu = c; }); ouvrir(null); }
        catch (e) { alerte("Impossible de reprendre cette version", e.message); }
      }) : el("span", { textContent: "En ligne" })))));
  } catch (e) { info.className = "erreur"; info.textContent = e.message; }
}
function aide() {
  const p = (t) => el("li", { textContent: t });
  dialogue(el("h2", { textContent: "Comment ça marche" }), el("ol", {},
    p("Clique sur un texte, une photo ou une vidéo du site, à droite. Ses réglages s'ouvrent à gauche."),
    p("Modifie. L'aperçu change tout de suite, mais le public ne voit encore rien."),
    p("Regarde aussi l'aperçu Téléphone : la plupart des visiteurs viennent de là."),
    p("Clique sur Publier. Le site public est à jour environ une minute plus tard.")),
    el("h2", { textContent: "Bon à savoir" }), el("ul", { style: "padding-left:1.3rem;display:grid;gap:.5rem" },
      p("Une erreur ? Annuler revient en arrière, et Anciennes versions retrouve tout ce qui a déjà été publié."),
      p("Les photos et vidéos sont allégées automatiquement. Pour les vidéos, utilise Chrome sur un ordinateur."),
      p("Pour annoncer un concert ou recruter, ajoute une rubrique : titre, texte, photos, vidéos et bouton."),
      p("Demande l'accord des personnes reconnaissables avant de publier leur image.")),
    el("div", { className: "fin" }, bouton("Compris", fermer, "fort")));
}
function acces(raison) {
  const a = G.cle.lire(), champCle = el("input", { id: "cle", type: "password", autocomplete: "off", spellcheck: false }), info = el("p", { className: "erreur", hidden: true });
  const entrer = async () => {
    const k = champCle.value.trim(), avant = G.cle.lire();
    if (!k) return;
    G.cle.garder(k);
    try { await G.verifier(); fermer(); await demarrer(); }
    catch (e) { if (avant) G.cle.garder(avant); else G.cle.oublier(); info.hidden = false; info.textContent = e.message; }
  };
  champCle.onkeydown = (e) => { if (e.key === "Enter") entrer(); };
  const copier = bouton("Copier le lien d'accès", async () => {
    const l = `${location.origin}${location.pathname}#cle=${encodeURIComponent(G.cle.lire())}`;
    try { await navigator.clipboard.writeText(l); copier.textContent = "Lien copié"; } catch { alerte("Copie refusée par le navigateur", "Autorise l'accès au presse-papiers, puis réessaie."); }
  });
  dialogue(el("h2", { textContent: "Accès" }), typeof raison === "string" && el("p", { className: "note", textContent: raison }),
    a && el("p", { textContent: "Ce navigateur est connecté. Pour donner l'accès à quelqu'un, envoie-lui le lien ci-dessous en privé : il contient la clé, et la personne qui l'ouvre peut modifier le site." }),
    a && el("div", { className: "boutons" }, copier, bouton("Déconnecter ce navigateur", () => { G.cle.oublier(); fermer(); etat(); }, "danger")),
    el("h2", { textContent: a ? "Changer de clé" : "Entrer une clé" }),
    !a && el("p", { textContent: "Si quelqu'un t'a envoyé un lien d'accès, ouvre-le : tu n'as rien d'autre à faire. Sinon, crée une clé avec le compte GitHub qui héberge le site :" }),
    el("ol", {}, el("li", {}, el("a", { href: G.lienCle, target: "_blank", rel: "noopener", textContent: "Ouvre la page de création de clé" }), "."),
      el("li", {}, "Dans Repository access, choisis Only select repositories, puis ", el("strong", { textContent: G.DEPOT.split("/")[1] }), "."),
      el("li", {}, "Dans Permissions, vérifie que Contents est sur Read and write."), el("li", {}, "Clique sur Generate token, copie la clé et colle-la ici.")),
    el("div", { className: "champ" }, el("label", { htmlFor: "cle", textContent: "Clé d'accès" }), champCle), info,
    el("div", { className: "fin" }, bouton(a ? "Fermer" : "Essayer sans publier", fermer), bouton("Se connecter", entrer, "fort")));
}

/* ---------- Démarrage ---------- */
async function demarrer(oublierBrouillon) {
  etat("Chargement du site");
  let d, souci;
  if (G.cle.lire()) try { d = await G.charger(); } catch (e) { souci = e.message; }
  d ??= { version: null, texte: await (await fetch("../content.json", { cache: "no-store" })).text() };
  const b = oublierBrouillon ? null : S.contenu && modifie() ? { contenu: S.contenu, fichiers: [], depart: S.depart } : await coffre("readonly", (s) => s.get("brouillon"));
  S.depart = d.texte; S.version = d.version;
  S.contenu = b ? completer(b.contenu) : JSON.parse(d.texte);
  b?.fichiers.forEach(([p, f]) => S.fichiers.set(p, f));
  // le brouillon part d'une version plus ancienne : le contrôle avant publication le signalera
  if (b && b.depart !== d.texte && modifie()) S.depart = b.depart;
  if (oublierBrouillon) garder();
  etat(); panneau(true); recharger();
  if (souci) acces(souci);
  else if (!G.cle.lire()) acces();
}

const recue = new URLSearchParams(location.hash.slice(1)).get("cle");
if (recue) { G.cle.garder(recue); history.replaceState(null, "", location.pathname); } // la clé disparaît de la barre d'adresse
document.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === "z" && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) { e.preventDefault(); $("#annuler").click(); }
});
demarrer().catch((e) => { console.error(e); $("#etat").textContent = "Le contenu du site n'a pas pu être chargé. Recharge la page."; });
