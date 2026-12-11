# JAM ESSEC — site vitrine

Site de **JAM**, l'association des musiciens de l'ESSEC (live since 1980).

Site statique (HTML / CSS / JS), sans build : GSAP (ScrollTrigger, Draggable) chargé depuis un CDN. DA pop / collage : aplats saturés, éclats, photos détourées, tickets et polaroids déplaçables.

## Lancer en local

```bash
python3 -m http.server 8000
```

puis ouvrir http://localhost:8000

## Modifier le contenu

- **Textes** : tout est dans `index.html`
- **Photos** : dossier `img/` (remplacer un fichier en gardant le même nom suffit)
- **Couleurs / typos** : variables en haut de `style.css`
- **Animations** : `main.js`

## À mettre à jour par le bureau actuel

- Lien Instagram / contact booking (section `#booking` et footer)
- Liste des scènes (section `#scenes`) avec les events de l'année en cours
- Photos de la saison en cours

## Mise en ligne

Hébergé avec GitHub Pages (branche `main`, dossier racine).
