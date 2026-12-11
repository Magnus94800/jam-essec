(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const NS = "http://www.w3.org/2000/svg";

  // deterministic pseudo-random so the shapes stay the same on every visit
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  /* ---------- irregular starburst rays ---------- */
  const bursts = { "burst-hero": "#72c1c3", "burst-scenes": "#ff7a3d", "burst-booking": "#ffdd2b" };
  document.querySelectorAll(".burst").forEach((el) => {
    const color = Object.entries(bursts).find(([k]) => el.classList.contains(k))?.[1] || "#fff";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "-100 -100 200 200");
    svg.setAttribute("preserveAspectRatio", "xMidYMid slice");
    let a = 0;
    while (a < 360) {
      const w = 6 + rnd() * 14;
      const gap = 6 + rnd() * 16;
      const r = 150;
      const p1 = [Math.cos((a * Math.PI) / 180) * r, Math.sin((a * Math.PI) / 180) * r];
      const p2 = [Math.cos(((a + w) * Math.PI) / 180) * r, Math.sin(((a + w) * Math.PI) / 180) * r];
      const poly = document.createElementNS(NS, "polygon");
      poly.setAttribute("points", `0,0 ${p1} ${p2}`);
      poly.setAttribute("fill", color);
      svg.appendChild(poly);
      a += w + gap;
    }
    el.appendChild(svg);
  });

  /* ---------- jagged top edges ---------- */
  const jag = (el) => {
    const pts = ["0% 70px"];
    let x = 0;
    while (x < 100) {
      const step = 2 + rnd() * 5;
      x = Math.min(100, x + step / 2);
      pts.push(`${x.toFixed(2)}% ${(rnd() * 25).toFixed(0)}px`);
      x = Math.min(100, x + step / 2);
      pts.push(`${x.toFixed(2)}% ${(45 + rnd() * 30).toFixed(0)}px`);
    }
    pts.push("100% 100%", "0% 100%");
    el.style.clipPath = `polygon(${pts.join(",")})`;
  };
  document.querySelectorAll(".jag-top").forEach(jag);

  /* ---------- setlist hover -> TV ---------- */
  const tvImg = document.getElementById("setlist-img");
  const items = document.querySelectorAll(".setlist-list li");
  items.forEach((li) => {
    const show = () => {
      items.forEach((i) => i.classList.remove("on"));
      li.classList.add("on");
      if (tvImg.getAttribute("src") !== li.dataset.img) tvImg.src = li.dataset.img;
    };
    li.addEventListener("mouseenter", show);
    li.addEventListener("click", show);
  });
  items[0]?.classList.add("on");
  // preload
  items.forEach((li) => { const i = new Image(); i.src = li.dataset.img; });

  if (typeof gsap === "undefined" || reduce) return;
  gsap.registerPlugin(ScrollTrigger);
  if (typeof Draggable !== "undefined") gsap.registerPlugin(Draggable);

  /* ---------- draggable tickets & polaroids ---------- */
  if (typeof Draggable !== "undefined") {
    let z = 10;
    Draggable.create(".ticket, .pola", {
      type: "x,y",
      onPress() { this.target.style.zIndex = ++z; gsap.to(this.target, { scale: 1.08, duration: 0.2 }); },
      onRelease() { gsap.to(this.target, { scale: 1, duration: 0.4, ease: "back.out(3)" }); },
    });
  }

  /* ---------- hero entrance ---------- */
  const tl = gsap.timeline({ defaults: { ease: "back.out(1.8)" } });
  tl.from(".logo-jam", { yPercent: 60, opacity: 0, duration: 0.9 })
    .from(".logo-essec", { scale: 0, rotate: -30, duration: 0.6 }, "-=0.4")
    .from(".hero-cut", { y: 200, opacity: 0, duration: 1, ease: "power3.out" }, "-=0.8")
    .from(".hero-nav > *", { x: -40, opacity: 0, stagger: 0.08, duration: 0.5 }, "-=0.8")
    .from(".badge-hero, .tag", { scale: 0, rotate: 90, stagger: 0.1, duration: 0.6 }, "-=0.4");

  /* ---------- parallax cutouts ---------- */
  const par = (sel, y, trigger) =>
    gsap.to(sel, { y, ease: "none", scrollTrigger: { trigger: trigger || sel, start: "top bottom", end: "bottom top", scrub: true } });
  ScrollTrigger.matchMedia({
    "(min-width: 901px)": () => {
      par(".hero-cut", -80, ".hero");
      par(".cut-a", -120, ".about");
      par(".cut-b", 80, ".about");
      par(".scenes-cut.l", -100, ".scenes");
      par(".scenes-cut.r", -160, ".scenes");
      par(".booking-cut", -90, ".booking");
    },
  });
  gsap.to(".setlist-bg", { xPercent: -8, ease: "none", scrollTrigger: { trigger: ".setlist", start: "top bottom", end: "bottom top", scrub: true } });

  /* ---------- pop-in reveals ---------- */
  const pop = (sel, trigger, extra = {}) =>
    gsap.from(sel, { scale: 0.4, opacity: 0, duration: 0.7, stagger: 0.06, ease: "back.out(2)", scrollTrigger: { trigger: trigger || sel, start: "top 82%" }, ...extra });

  gsap.from(".about-text", { y: 80, opacity: 0, duration: 1, ease: "power4.out", scrollTrigger: { trigger: ".about-text", start: "top 85%" } });
  pop(".fact", ".facts");
  gsap.from(".scenes-title", { scale: 0.6, rotate: -6, opacity: 0, duration: 0.9, ease: "back.out(2)", scrollTrigger: { trigger: ".scenes-title", start: "top 85%" } });
  gsap.from(".ticket", { y: -300, rotate: () => gsap.utils.random(-60, 60), opacity: 0, duration: 1, stagger: 0.05, ease: "bounce.out", scrollTrigger: { trigger: ".tickets", start: "top 85%" } });
  gsap.from(".vibes-title span", { yPercent: 100, opacity: 0, stagger: 0.1, duration: 0.8, ease: "back.out(2)", scrollTrigger: { trigger: ".vibes-title", start: "top 85%" } });
  pop(".vibe .tv, .vibe .polaroid", ".vibe-row");
  pop(".label", ".vibe-row", { delay: 0.3 });
  gsap.from(".setlist-list", { x: -160, opacity: 0, duration: 0.8, ease: "back.out(1.6)", scrollTrigger: { trigger: ".setlist-list", start: "top 85%" } });
  pop(".setlist-tv .tv", ".setlist-tv");
  gsap.from(".wanted", { rotate: 25, y: 120, opacity: 0, duration: 0.9, ease: "back.out(1.6)", scrollTrigger: { trigger: ".wanted", start: "top 90%" } });
  gsap.from(".gallery-title", { scale: 0.5, opacity: 0, duration: 0.8, ease: "back.out(2)", scrollTrigger: { trigger: ".gallery-title", start: "top 85%" } });
  gsap.from(".pola", { y: 160, rotate: () => gsap.utils.random(-40, 40), opacity: 0, duration: 0.9, stagger: 0.06, ease: "back.out(1.4)", scrollTrigger: { trigger: ".pola-wall", start: "top 85%" } });
  gsap.from(".booking-title", { scale: 0.5, rotate: -8, opacity: 0, duration: 0.9, ease: "back.out(2)", scrollTrigger: { trigger: ".booking-title", start: "top 85%" } });
  pop(".cta, .step", ".booking-text");

  /* ---------- wiggle stickers forever ---------- */
  gsap.utils.toArray(".tag, .label").forEach((el, i) => {
    gsap.to(el, { rotate: `+=${i % 2 ? 4 : -4}`, duration: 1.4 + i * 0.2, yoyo: true, repeat: -1, ease: "sine.inOut" });
  });
})();
