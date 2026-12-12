(() => {
  // Aléatoire fixe : les découpes sont identiques à chaque visite.
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  /* Bords déchirés entre les sections */
  document.querySelectorAll(".jag").forEach((el) => {
    const pts = [];
    let x = 0, up = true;
    while (x < 100) {
      const h = up ? rnd() * 0.35 : 0.55 + rnd() * 0.45;
      pts.push(`${x.toFixed(1)}% calc(var(--tooth) * ${h.toFixed(2)})`);
      x += 3 + rnd() * 7;
      up = !up;
    }
    pts.push("100% calc(var(--tooth) * .5)", "100% 100%", "0 100%");
    el.style.clipPath = `polygon(${pts.join(",")})`;
  });

  /* Grand éclat irrégulier derrière les photos détourées */
  document.querySelectorAll(".shard").forEach((el) => {
    const pts = [];
    for (let i = 0; i < 22; i++) {
      const a = ((i + rnd() * 0.5) / 22) * Math.PI * 2;
      const r = i % 2 ? 20 + rnd() * 10 : 52 + rnd() * 45;
      pts.push(`${(66 + Math.cos(a) * r).toFixed(1)},${(52 + Math.sin(a) * r).toFixed(1)}`);
    }
    el.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points="${pts.join(" ")}" style="fill:var(--${el.dataset.color})"/></svg>`;
  });

  /* Sur scène : le choix change l'image de la télé */
  const tv = document.getElementById("tv-img");
  const buttons = [...document.querySelectorAll(".stage button")];
  const show = (b) => {
    buttons.forEach((o) => o.setAttribute("aria-pressed", o === b));
    tv.src = b.dataset.img;
    tv.alt = b.dataset.alt;
  };
  buttons.forEach((b) => {
    b.addEventListener("click", () => show(b));
    b.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && show(b));
  });

  if (typeof gsap === "undefined" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  gsap.registerPlugin(ScrollTrigger);

  gsap.from(".logo", { yPercent: 25, scaleY: 0.3, transformOrigin: "bottom", duration: 0.8, ease: "back.out(1.6)" });
  gsap.from(".hero-cut", { y: 160, duration: 0.9, ease: "back.out(1.3)", delay: 0.1 });
  gsap.from(".hero .shard", { scale: 0.4, transformOrigin: "66% 52%", duration: 0.9, ease: "back.out(1.4)" });

  [[".about-cut", 120], [".booking-cut", 120]].forEach(([sel, x]) =>
    gsap.from(sel, { x, ease: "none", scrollTrigger: { trigger: sel, start: "top bottom", end: "center center", scrub: 0.5 } })
  );
  addEventListener("load", () => ScrollTrigger.refresh());
})();
