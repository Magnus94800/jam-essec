/* Lecture et publication du site sur GitHub. La clé reste dans ce navigateur, elle n'est jamais écrite dans le site. */
const [compte, projet] = location.hostname.endsWith(".github.io")
  ? [location.hostname.split(".")[0], location.pathname.split("/")[1]]
  : ["magnus94800", "jam-essec"];
export const DEPOT = `${compte}/${projet}`;
const BRANCHE = "main", API = `https://api.github.com/repos/${DEPOT}`, RANGEMENT = "jam-admin-cle";

export const cle = {
  lire: () => localStorage.getItem(RANGEMENT) || "",
  garder: (k) => localStorage.setItem(RANGEMENT, k),
  oublier: () => localStorage.removeItem(RANGEMENT),
};
export const lienCle = `https://github.com/settings/personal-access-tokens/new?name=Admin+JAM+ESSEC&description=Espace+admin+du+site&target_name=${compte}&expires_in=none&contents=write`;

async function api(chemin, { brut, corps, methode } = {}) {
  let r;
  try {
    r = await fetch(API + chemin, {
      method: methode || (corps ? "POST" : "GET"), cache: "no-store",
      headers: { Authorization: `Bearer ${cle.lire()}`, Accept: brut ? "application/vnd.github.raw+json" : "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
      body: corps && JSON.stringify(corps),
    });
  } catch { throw new Error("Pas de connexion à Internet, ou GitHub ne répond pas. Réessaie dans un instant."); }
  if (r.ok) return brut ? r.text() : r.json();
  const e = new Error(r.status === 401 ? "La clé d'accès n'est plus valable. Reconnecte-toi avec une nouvelle clé."
    : r.status === 403 || r.status === 404 ? "Cette clé ne donne pas accès au site. Vérifie qu'elle a bien le droit « Contents : Read and write » sur le projet jam-essec."
    : `GitHub a répondu par une erreur (${r.status}). Réessaie dans un instant.`);
  e.code = r.status;
  throw e;
}

export async function verifier() {
  const d = await api("");
  if (d.permissions && !d.permissions.push) throw new Error("Cette clé permet de lire le site, mais pas de le modifier. Il lui faut le droit « Contents : Read and write ».");
}
const tete = async () => (await api(`/git/ref/heads/${BRANCHE}`)).object.sha;
const lire = (fichier, version) => api(`/contents/${fichier}?ref=${version}`, { brut: true });

export async function charger() {
  const version = await tete();
  return { version, texte: await lire("content.json", version) };
}
export const historique = async () => (await api(`/commits?sha=${BRANCHE}&path=content.json&per_page=40`))
  .map((c) => ({ version: c.sha, date: new Date(c.commit.committer.date), message: c.commit.message.split("\n")[0] }));
export const ancien = async (version) => JSON.parse(await lire("content.json", version));
export const mediatheque = async () => (await api(`/git/trees/${BRANCHE}?recursive=1`)).tree
  .filter((f) => f.type === "blob" && /^(img|video)\//.test(f.path)).map((f) => f.path);

const base64 = (blob) => new Promise((ok, non) => {
  const l = new FileReader();
  l.onload = () => ok(l.result.split(",")[1]);
  l.onerror = () => non(l.error);
  l.readAsDataURL(blob);
});

/* Tout part en une seule fois : soit tout est publié, soit rien ne change. */
export async function publier({ contenu, texteDepart, fichiers, message, retoucher, forcer, avance }) {
  const version = await tete();
  if (!forcer && (await lire("content.json", version)) !== texteDepart) {
    const e = new Error("conflit");
    e.conflit = true;
    throw e;
  }
  const entrees = [];
  let n = 0;
  for (const [path, blob] of fichiers) {
    avance(`Envoi des fichiers, ${++n} sur ${fichiers.length}`);
    const { sha } = await api("/git/blobs", { corps: { content: await base64(blob), encoding: "base64" } });
    entrees.push({ path, mode: "100644", type: "blob", sha });
  }
  avance("Enregistrement du site");
  const texte = JSON.stringify(contenu, null, 2) + "\n";
  entrees.push({ path: "content.json", mode: "100644", type: "blob", content: texte });
  for (const page of ["index.html", "mentions-legales.html"])
    entrees.push({ path: page, mode: "100644", type: "blob", content: retoucher(page, await lire(page, version)) });
  const depart = await api(`/git/commits/${version}`);
  const arbre = await api("/git/trees", { corps: { base_tree: depart.tree.sha, tree: entrees } });
  const pas = await api("/git/commits", { corps: { message, tree: arbre.sha, parents: [version] } });
  await api(`/git/refs/heads/${BRANCHE}`, { methode: "PATCH", corps: { sha: pas.sha } });
  return { version: pas.sha, texte };
}
