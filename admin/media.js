/* Photos et vidéos : allégées dans le navigateur avant d'être envoyées, pour que le site reste rapide. */
const nom = (f, ext) => {
  const s = f.name.replace(/\.[^.]+$/, "").normalize("NFD").replace(/[^\w\s-]/g, "").trim().toLowerCase().replace(/[\s_]+/g, "-").slice(0, 40) || "fichier";
  return `${s}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}.${ext}`;
};
const enBlob = (toile, type, q) => new Promise((ok) => toile.toBlob(ok, type, q));
const toile = (w, h) => Object.assign(document.createElement("canvas"), { width: Math.round(w), height: Math.round(h) });

async function compresser(c, opaque) {
  let b = await enBlob(c, "image/webp", 0.82);
  if (b?.type === "image/webp") return [b, "webp"];
  b = opaque ? await enBlob(c, "image/jpeg", 0.84) : await enBlob(c, "image/png"); // Safari n'écrit pas le WebP
  return [b, opaque ? "jpg" : "png"];
}

export async function image(f, { cote = 1600, partage } = {}) {
  if (f.type === "image/svg+xml") return { chemin: `img/${nom(f, "svg")}`, blob: f };
  let src;
  try { src = await createImageBitmap(f, { imageOrientation: "from-image" }); }
  catch { throw new Error(/hei[cf]/i.test(f.type + f.name)
    ? `« ${f.name} » est au format HEIC de l'iPhone, que ce navigateur ne lit pas. Exporte-la en JPEG, ou ouvre cette page dans Safari.`
    : `« ${f.name} » n'est pas une image lisible. Utilise une photo JPEG, PNG ou WebP.`); }
  if (partage) { // aperçu des réseaux sociaux : 1200 × 630, en JPEG
    const c = toile(1200, 630), z = Math.max(1200 / src.width, 630 / src.height);
    c.getContext("2d").drawImage(src, (1200 - src.width * z) / 2, (630 - src.height * z) / 2, src.width * z, src.height * z);
    return { chemin: `img/${nom(f, "jpg")}`, blob: await enBlob(c, "image/jpeg", 0.86), taille: [1200, 630] };
  }
  const z = Math.min(1, cote / Math.max(src.width, src.height)), c = toile(src.width * z, src.height * z), g = c.getContext("2d");
  g.imageSmoothingQuality = "high";
  g.drawImage(src, 0, 0, c.width, c.height);
  const [blob, ext] = await compresser(c, f.type === "image/jpeg");
  return { chemin: `img/${nom(f, ext)}`, blob, taille: [c.width, c.height] };
}

/* Zone gardée dans la vidéo, en pixels, après rotation */
function zone(r, w, h) {
  const [W, H] = r.tour % 180 ? [h, w] : [w, h];
  const a = r.vertical ? 9 / 16 : W / H;
  const pair = (n) => Math.floor(n / 2) * 2;
  const cw = Math.min(W, H * a) / r.zoom, ch = cw / a;
  return { W, H, left: pair((W - cw) * r.x), top: pair((H - ch) * r.y), width: pair(cw), height: pair(ch) };
}
export function dessiner(c, v, r) {
  const z = zone(r, v.videoWidth, v.videoHeight), g = c.getContext("2d"), k = c.width / z.width;
  g.save();
  g.scale(k, k);
  g.translate(-z.left, -z.top);
  g.translate(z.W / 2, z.H / 2);
  g.rotate((r.tour * Math.PI) / 180);
  g.drawImage(v, -v.videoWidth / 2, -v.videoHeight / 2);
  g.restore();
}
export function format(v, r) {
  if (r.vertical) return [576, 1024];
  const z = zone(r, v.videoWidth, v.videoHeight), k = Math.min(1, 1280 / Math.max(z.width, z.height));
  return [Math.round((z.width * k) / 2) * 2, Math.round((z.height * k) / 2) * 2];
}

export async function video(f, v, r, avance) {
  const M = await import("./mediabunny.min.mjs");
  const [width, height] = format(v, r), z = zone(r, v.videoWidth, v.videoHeight);
  const bitrate = r.vertical ? 1.4e6 : 2e6;
  if (typeof VideoEncoder === "undefined" || !(await M.canEncodeVideo("avc", { width, height, bitrate })))
    throw new Error("Ce navigateur ne sait pas préparer les vidéos. Ouvre cette page dans Chrome ou Edge, sur un ordinateur.");
  const aac = await M.canEncodeAudio("aac", { numberOfChannels: 2, sampleRate: 48000, bitrate: 128e3 });
  const cible = new M.BufferTarget();
  const tache = await M.Conversion.init({
    input: new M.Input({ source: new M.BlobSource(f), formats: M.ALL_FORMATS }),
    output: new M.Output({ format: new M.Mp4OutputFormat({ fastStart: "in-memory" }), target: cible }),
    tracks: "primary",
    trim: { start: r.debut, end: r.debut + r.duree },
    tags: {}, // ni lieu ni date de tournage dans le fichier publié
    video: { width, height, fit: "fill", rotate: r.tour, allowTransformationMetadata: false, crop: { left: z.left, top: z.top, width: z.width, height: z.height },
      codec: "avc", bitrate, frameRate: 30, keyFrameInterval: 2, forceTranscode: true },
    audio: r.son ? { codec: aac ? "aac" : "opus", bitrate: 128e3, numberOfChannels: 2, sampleRate: 48000, forceTranscode: true } : { discard: true },
  });
  if (!tache.isValid) throw new Error("Cette vidéo ne peut pas être préparée par ce navigateur. Essaie avec Chrome, ou exporte-la d'abord en MP4.");
  tache.onProgress = avance;
  await tache.execute();
  const c = toile(width, height);
  v.pause();
  await new Promise((ok) => { v.onseeked = ok; v.currentTime = r.debut + 0.05; });
  dessiner(c, v, r);
  const [poster, ext] = await compresser(c, true), racine = nom(f, "mp4");
  return { chemin: `video/${racine}`, blob: new Blob([cible.buffer], { type: "video/mp4" }), affiche: `video/${racine.replace(/mp4$/, ext)}`, blobAffiche: poster,
    sansSon: r.son && !tache.utilizedTracks.some((t) => t.type === "audio" || t.isAudioTrack?.()) };
}
