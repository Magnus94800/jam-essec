# JAM ESSEC, site vitrine

Site de **JAM**, l'association des musiciens de l'ESSEC.

- Site public : https://magnus94800.github.io/jam-essec/
- Espace admin : https://magnus94800.github.io/jam-essec/admin/

## Modifier le site

Tout se fait dans l'espace admin, sans toucher au code : textes, photos, vidéos, couleurs, ordre des rubriques, nouvelles rubriques.

1. Ouvrir l'espace admin et entrer la clé d'accès, ou ouvrir le lien d'accès reçu en privé. Le navigateur s'en souvient.
2. Cliquer sur un élément du site, à droite. Ses réglages s'ouvrent à gauche.
3. Cliquer sur **Publier**. Le site public est à jour environ une minute plus tard.

En cas d'erreur : **Annuler**, ou **Anciennes versions** pour retrouver tout ce qui a déjà été publié.
Pour ajouter une vidéo, utiliser Chrome sur un ordinateur. Il n'y a pas de maximum : les quatre premières remplissent les lettres L, I, V, E, les suivantes les remplacent à tour de rôle.

## Donner ou retirer l'accès

L'accès repose sur une clé GitHub limitée à ce projet, avec le seul droit « Contents : Read and write ». L'espace admin explique comment la créer.

- Donner l'accès : Accès, puis « Copier le lien d'accès », et l'envoyer en privé.
- Retirer l'accès à tout le monde, en fin de mandat par exemple : supprimer la clé sur https://github.com/settings/personal-access-tokens, puis en créer une nouvelle.

Ne jamais écrire la clé dans ce projet : il est public.

## Pour les développeurs

Site statique (HTML, CSS, JavaScript), sans build, hébergé par GitHub Pages (branche `main`, dossier racine).

```bash
python3 -m http.server 8000
```

- `content.json` : tout le contenu
- `index.html`, `main.js`, `style.css` : le site ; `data-text` et `data-list` relient la page à `content.json`
- `admin/schema.js` : la liste de ce qui est modifiable ; `admin/admin.js` : l'interface ; `admin/media.js` : allègement des photos et vidéos ; `admin/github.js` : publication
- `lib/` : GSAP 3.12.5 ; `admin/mediabunny.min.mjs` : Mediabunny 1.66.7 (licence MPL-2.0)
- À chaque changement de `style.css` ou `main.js`, augmenter le numéro `?v=` dans les pages HTML
