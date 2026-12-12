# JAM ESSEC — site vitrine

Site de **JAM**, l'association des musiciens de l'ESSEC (live since 1980).

Site statique (HTML / CSS / JS), sans build. GSAP est chargé depuis un CDN pour les animations.

## Lancer en local

```bash
python3 -m http.server 8000
```

puis ouvrir http://localhost:8000

## Modifier le contenu

Photos, affiches et listes de concerts sont dans `content.json`. Pour ajouter une affiche :
déposer l'image dans `img/`, puis ajouter une ligne en haut de la liste `affiches`.

- `live` : vidéos de concert (MP4 H.264, 10 à 15 s, 3 Mo au plus ; 576×1024, ou 960×540 avec `"large": true`, les larges allant par deux) avec leur image d'attente. `video/niveaux.json` contient les niveaux sonores qui animent l'égaliseur ; une vidéo absente de ce fichier fonctionne sans l'animation
- `accueil` : images détourées (WebP transparent, contour blanc inclus)
- `affiches` : `image` et `titre` (le titre n'est pas affiché, il sert aux lecteurs d'écran)
- `lieux` : les logos, passés en blanc automatiquement (`couleur: true` garde les couleurs) ; sans `logo`, le nom s'affiche
- `lieuxFond` : les deux photos en fond des logos
- `ambiances` : les quatre photos d'événements (format 3/2)
- `instruments` : `cadrage` règle la partie visible de la photo (`"40% 50%"`)
- `tarifs` : prix repris de la plaquette 2024-2025, à confirmer par le bureau
- `contact` : grande photo du bas de page
- `photos` : `format` vaut `carre` ou `large`, `filtre` vaut `rouge`, `jaune`, `nb`, `vif` ou rien
- **Textes fixes** : `index.html`
- **Couleurs** : noir, blanc, rouge, jaune, en haut de `style.css`
- **Animations** : `main.js`

## Mise en ligne

Hébergé avec GitHub Pages (branche `main`, dossier racine).

`mentions-legales.html` : à compléter avec le nom de la personne qui préside l'association, l'adresse du siège et le numéro RNA.

`taille` (affiches, accueil) : largeur et hauteur de l'image en pixels, pour que la page ne bouge pas pendant le chargement. Images : 1 100 px de large au plus.
