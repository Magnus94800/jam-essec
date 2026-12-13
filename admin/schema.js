/* Ce que l'on peut modifier, rubrique par rubrique. Pour rendre un nouveau texte modifiable : l'ajouter ici et dans content.json. */
const texte = (cle, nom, plus) => ({ type: "texte", cle, nom, ...plus });
const long = (cle, nom, plus) => ({ type: "long", cle, nom, ...plus });
const image = (cle, nom, plus) => ({ type: "image", cle, nom, ...plus });
const alt = texte("alt", "Ce qu'on voit sur l'image", { aide: "Pour Google et les personnes malvoyantes. N'apparaît pas sur le site." });
const t = (cle, nom, plus) => texte(`textes.${cle}`, nom, plus);

export const FONDS = [["", "D'origine"], ["noir", "Noir"], ["blanc", "Blanc"], ["rouge", "Rouge"], ["jaune", "Jaune"]];
export const PAGES = {
  general: { nom: "Réglages généraux", champs: [
    image("general.logo", "Logo en haut à gauche", { sansAlt: true, logo: true }),
    texte("general.titre", "Titre du site", { aide: "Affiché dans l'onglet du navigateur et sur Google." }),
    long("general.description", "Description du site", { aide: "Le petit texte sous le titre, sur Google et les réseaux sociaux." }),
    image("general.partage", "Image de partage", { sansAlt: true, partage: true, aide: "Affichée quand on envoie le lien du site sur WhatsApp, Instagram ou LinkedIn. Format 1200 × 630." }),
    image("general.icone", "Icône de l'onglet", { sansAlt: true, logo: true, cote: 256, aide: "Une petite image carrée." })] },
  couleurs: { nom: "Couleurs", champs: ["rouge", "jaune", "noir", "blanc"].map((k) => ({ type: "couleur", cle: `couleurs.${k}`, nom: k[0].toUpperCase() + k.slice(1) })),
    note: "Ces quatre couleurs sont utilisées partout sur le site. Le fond de chaque rubrique se choisit dans la rubrique." },
  menu: { nom: "Menu du haut", listes: [{ cle: "menu", nom: "Liens du menu", un: "un lien", vide: { texte: "Nouveau", lien: "#contact" }, titre: "texte",
    champs: [texte("texte", "Texte"), { type: "cible", cle: "lien", nom: "Où mène-t-il ?" }], aide: "Deux ou trois liens courts, sinon ils ne tiennent pas sur téléphone. Le dernier est mis en couleur." }] },
  top: { nom: "Accueil", champs: [t("accueil1", "Grand mot"), t("accueil2", "Second mot", { aide: "Visible sur téléphone, sous le premier." }),
    image("accueil", "Photo du groupe", { taille: true, aide: "Utilise une image détourée (PNG sans fond), avec les gens coupés en bas." })] },
  mentions: { nom: "Mentions légales", page: "mentions-legales.html", champs: [t("pied", "Texte du lien en bas du site")],
    listes: [{ cle: "mentions", nom: "Paragraphes", un: "un paragraphe", titre: "titre", vide: { titre: "Nouveau titre", texte: "" }, champs: [texte("titre", "Titre"), long("texte", "Texte")] }] },
};
const cadrage = { cadrage: true };
export const RUBRIQUES = {
  affiches: { nom: "Affiches", champs: [t("affiches", "Titre")], listes: [{ cle: "affiches", nom: "Affiches", un: "des affiches", titre: "titre", image: "image", taille: true, vide: { titre: "" },
    champs: [image("image", "Affiche", { taille: true, sansAlt: true }), texte("titre", "Nom de l'affiche", { aide: "N'apparaît pas sur le site, utile pour Google." })] }] },
  photos: { nom: "Photos", champs: [t("photos", "Titre")], listes: [{ cle: "photos", nom: "Photos", un: "des photos", titre: "alt", image: "image", vide: { alt: "", format: "large", filtre: "vif" },
    champs: [image("image", "Photo", cadrage), alt,
      { type: "choix", cle: "filtre", nom: "Couleur", options: [["vif", "Couleurs vives"], ["", "Naturelle"], ["nb", "Noir et blanc"], ["rouge", "Teintée en rouge"], ["jaune", "Teintée en jaune"]] },
      { type: "choix", cle: "format", nom: "Forme", options: [["large", "Rectangle"], ["carre", "Carré"]] }], aide: "Elles se répartissent sur trois bandes, dans cet ordre." }] },
  live: { nom: "Vidéos de concert", champs: [t("liveSuite", "Phrase sous le mot LIVE"), t("ecouter", "Bouton pour mettre le son"), t("couper", "Bouton pour couper le son"), t("suivante", "Bouton pour changer de vidéo")],
    listes: [{ cle: "live", nom: "Vidéos", un: "une vidéo", titre: "alt", image: "image", video: true, vide: { alt: "" },
      champs: [{ type: "video", cle: "video", nom: "Vidéo", vertical: true, cadrage: true }, texte("alt", "Ce qu'on voit", { aide: "Pour les personnes malvoyantes. N'apparaît pas sur le site." })], aide: "Mets-en autant que tu veux. Les quatre premières remplissent les lettres L, I, V et E. Les suivantes les remplacent à tour de rôle : la cinquième passe dans le L, la sixième dans le I, etc." }] },
  musiciens: { nom: "Musiciens", champs: [t("musiciens", "Titre")], listes: [{ cle: "instruments", nom: "Instruments", un: "un instrument", titre: "titre", image: "image", vide: { titre: "Nouveau" },
    champs: [texte("titre", "Instrument"), image("image", "Photo", { ...cadrage, sansAlt: true })] }] },
  ambiances: { nom: "Événements", champs: [t("ambiances", "Titre")], listes: [{ cle: "ambiances", nom: "Types d'événements", un: "un événement", titre: "titre", image: "image", vide: { titre: "Nouveau", alt: "" },
    champs: [texte("titre", "Nom affiché sous la photo"), image("image", "Photo", cadrage), alt], aide: "Quatre est l'idéal. Au-delà, les photos rapetissent." }] },
  lieux: { nom: "Clients", champs: [t("lieux", "Titre"), t("lieuxPlus", "Phrase de fin")], listes: [
    { cle: "lieux", nom: "Clients", un: "un client", titre: "titre", image: "logo", logo: true, vide: { titre: "Nouveau client" },
      champs: [texte("titre", "Nom"), image("logo", "Logo", { direct: true, sansAlt: true, logo: true, facultatif: true, cote: 800, aide: "Un logo sans fond (PNG ou SVG). Sans logo, le nom s'affiche en toutes lettres." }),
        { type: "oui", cle: "couleur", nom: "Garder les couleurs du logo", aide: "Sinon il est affiché en blanc." }] },
    { cle: "lieuxFond", nom: "Photos de fond", un: "une photo", image: "image", vide: {}, champs: [image("image", "Photo", { ...cadrage, sansAlt: true })] }] },
  tarifs: { nom: "Tarifs", champs: [t("tarifs", "Titre"), t("tarifsStyle", "Première question")], listes: [
    { cle: "tarifs.formules", nom: "Styles de concert", un: "un style", titre: "titre", vide: { titre: "Nouveau", detail: "", prixHeure: 100 }, champs: [texte("titre", "Nom"), texte("detail", "Détail"), { type: "nombre", cle: "prixHeure", nom: "Prix par heure, en euros" }] },
    { cle: "tarifs.materiel", nom: "Options de matériel", un: "une option", titre: "titre", vide: { titre: "Nouveau", detail: "", prix: 0 }, champs: [texte("titre", "Nom"), texte("detail", "Détail"), { type: "nombre", cle: "prix", nom: "Prix, en euros" }] }],
    suite: [t("tarifsTemps", "Deuxième question"), { type: "heures", cle: "tarifs.heures", nom: "Durées proposées, en heures", aide: "Par exemple : 1, 2, 3, 4." }, t("tarifsMateriel", "Troisième question"),
      t("tarifsTotal", "Mot devant le total"), texte("tarifs.lignes.concert", "Ligne du concert"), texte("tarifs.lignes.transport", "Ligne du matériel, s'il est payant"), texte("tarifs.lignes.surPlace", "Ligne du matériel, s'il est gratuit"),
      t("tarifsNote", "Phrase en gros"), long("textes.tarifsDetail", "Explication"), t("tarifsFin", "Mention finale")] },
  contact: { nom: "Contact", champs: [t("contact", "Titre"), t("contactBandeau", "Bandeau sous le titre"), t("contactAvant", "Phrase avant les cases"), t("contactApres", "Phrase après les cases"), image("contact", "Photo", cadrage)], listes: [
    { cle: "contactListe", nom: "Cases", un: "une case", titre: "texte", vide: { texte: "nouveau" }, champs: [texte("texte", "Texte")] },
    { cle: "liens", nom: "Moyens de contact", un: "un contact", titre: "titre", vide: { type: "lien", titre: "Nouveau", texte: "", lien: "https://" },
      champs: [{ type: "choix", cle: "type", nom: "Dessin", options: [["instagram", "Instagram"], ["email", "E-mail"], ["telephone", "Téléphone"], ["video", "Vidéo"], ["lien", "Flèche"]] },
        texte("titre", "Petit titre"), texte("texte", "Texte affiché"), texte("lien", "Adresse", { aide: "Une adresse https://…, une adresse e-mail ou un numéro de téléphone." })] }] },
};
export const LIBRE = { nom: "Rubrique ajoutée", champs: [texte("titre", "Titre"), long("texte", "Texte"), texte("bouton", "Texte du bouton", { aide: "Laisse vide pour ne pas mettre de bouton." }), { type: "cible", cle: "lien", nom: "Où mène le bouton ?" }],
  listes: [{ cle: "medias", nom: "Photos et vidéos", un: "des photos", titre: "alt", image: "image", mixte: true, vide: { alt: "" },
    champs: [{ type: "media", nom: "Fichier", cadrage: true }, alt, { type: "oui", cle: "entiere", nom: "Montrer l'image entière", aide: "Sinon elle est recadrée pour remplir sa place." }] }] };
