(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const hasGsap = typeof window.gsap !== "undefined";

  /* ---------- loader ---------- */
  const count = document.querySelector(".loader-count");
  let n = 1980;
  const target = new Date().getFullYear();
  const tick = setInterval(() => {
    n = Math.min(n + 2, target);
    if (count) count.textContent = n;
    if (n >= target) clearInterval(tick);
  }, 30);
  const finish = () => document.body.classList.add("loaded");
  window.addEventListener("load", () => setTimeout(finish, reduce ? 0 : 900));
  setTimeout(finish, 4000); // safety net

  /* ---------- custom cursor ---------- */
  const cursor = document.querySelector(".cursor");
  const label = document.querySelector(".cursor-label");
  if (fine && cursor) {
    let x = innerWidth / 2, y = innerHeight / 2, cx = x, cy = y;
    addEventListener("mousemove", (e) => { x = e.clientX; y = e.clientY; });
    const loop = () => {
      cx += (x - cx) * 0.2; cy += (y - cy) * 0.2;
      cursor.style.transform = `translate(${cx}px, ${cy}px)`;
      requestAnimationFrame(loop);
    };
    loop();
    document.querySelectorAll("[data-cursor]").forEach((el) => {
      el.addEventListener("mouseenter", () => { label.textContent = el.dataset.cursor; cursor.classList.add("big"); });
      el.addEventListener("mouseleave", () => cursor.classList.remove("big"));
    });
  }

  /* ---------- split manifesto into words ---------- */
  document.querySelectorAll(".reveal-words").forEach((p) => {
    const walk = (node) => {
      [...node.childNodes].forEach((c) => {
        if (c.nodeType === 3) {
          const frag = document.createDocumentFragment();
          c.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) frag.append(part);
            else { const s = document.createElement("span"); s.className = "w"; s.textContent = part; frag.append(s); }
          });
          c.replaceWith(frag);
        } else if (c.nodeType === 1) walk(c);
      });
    };
    walk(p);
  });

  /* ---------- scene list hover preview ---------- */
  const preview = document.querySelector(".scene-preview");
  const previewImg = preview?.querySelector("img");
  if (fine && preview) {
    let px = 0, py = 0, tx = 0, ty = 0;
    const list = document.querySelector(".scene-list");
    list.addEventListener("mousemove", (e) => { tx = e.clientX; ty = e.clientY; });
    list.querySelectorAll("li").forEach((li) => {
      li.addEventListener("mouseenter", () => { previewImg.src = li.dataset.img; preview.classList.add("on"); });
    });
    list.addEventListener("mouseleave", () => preview.classList.remove("on"));
    const follow = () => {
      px += (tx - px) * 0.12; py += (ty - py) * 0.12;
      preview.style.left = px + 120 + "px"; preview.style.top = py + "px";
      requestAnimationFrame(follow);
    };
    follow();
  }

  /* ---------- tilt cards ---------- */
  if (fine) {
    document.querySelectorAll(".tilt").forEach((el) => {
      el.addEventListener("mousemove", (e) => {
        const r = el.getBoundingClientRect();
        const dx = (e.clientX - r.left) / r.width - 0.5;
        const dy = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = `perspective(900px) rotateY(${dx * 10}deg) rotateX(${-dy * 10}deg)`;
      });
      el.addEventListener("mouseleave", () => { el.style.transform = ""; });
    });
  }

  if (!hasGsap || reduce) {
    document.querySelectorAll(".reveal-words .w").forEach((w) => (w.style.opacity = 1));
    document.querySelectorAll("[data-count]").forEach((el) => (el.textContent = el.dataset.count));
    return;
  }

  gsap.registerPlugin(ScrollTrigger);

  /* ---------- smooth scroll ---------- */
  if (typeof window.Lenis !== "undefined") {
    const lenis = new Lenis({ lerp: 0.09 });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    document.querySelectorAll('a[href^="#"]').forEach((a) =>
      a.addEventListener("click", (e) => {
        const t = document.querySelector(a.getAttribute("href"));
        if (t) { e.preventDefault(); lenis.scrollTo(t, { offset: 0 }); }
      })
    );
  }

  /* ---------- hero intro ---------- */
  gsap.from(".hero-jam", { yPercent: 40, opacity: 0, duration: 1.6, ease: "expo.out", delay: 1.1 });
  gsap.from(".hero-float", { scale: 0.4, opacity: 0, duration: 1.4, ease: "expo.out", stagger: 0.12, delay: 1.3 });
  gsap.from([".hero-kicker", ".hero-sub", ".sticker"], { y: 30, opacity: 0, duration: 1, stagger: 0.1, delay: 1.5, ease: "power3.out" });

  /* parallax floats */
  document.querySelectorAll(".hero-float").forEach((el) => {
    gsap.to(el, {
      y: () => parseFloat(el.dataset.speed) * innerHeight * 1.4,
      rotate: "+=" + parseFloat(el.dataset.speed) * 30,
      ease: "none",
      scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true },
    });
  });
  gsap.to(".hero-jam", { yPercent: 25, scale: 0.92, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });

  /* mouse parallax on hero */
  if (fine) {
    const hero = document.querySelector(".hero");
    hero.addEventListener("mousemove", (e) => {
      const dx = e.clientX / innerWidth - 0.5, dy = e.clientY / innerHeight - 0.5;
      document.querySelectorAll(".hero-float img").forEach((img, i) => {
        gsap.to(img, { x: dx * (20 + i * 12), y: dy * (20 + i * 12), duration: 1, ease: "power3.out" });
      });
    });
  }

  /* ---------- manifesto words ---------- */
  gsap.to(".reveal-words .w", {
    opacity: 1, stagger: 0.05, ease: "none",
    scrollTrigger: { trigger: ".manifesto-text", start: "top 80%", end: "bottom 45%", scrub: true },
  });
  gsap.utils.toArray(".manifesto-grid figure").forEach((f, i) => {
    gsap.from(f, { clipPath: "inset(100% 0 0 0)", duration: 1.4, ease: "expo.out", delay: i * 0.1, scrollTrigger: { trigger: f, start: "top 85%" } });
    gsap.to(f.querySelector("img"), { yPercent: -12, ease: "none", scrollTrigger: { trigger: f, scrub: true } });
  });

  /* counters */
  document.querySelectorAll("[data-count]").forEach((el) => {
    const end = +el.dataset.count;
    const start = end > 1000 && end < 2100 ? 1900 : 0;
    const o = { v: start };
    gsap.to(o, {
      v: end, duration: 2, ease: "power3.out",
      onUpdate: () => (el.textContent = Math.round(o.v).toLocaleString("fr-FR").replace(/ | /g, end < 2100 ? "" : " ")),
      scrollTrigger: { trigger: el, start: "top 90%", once: true },
    });
  });

  /* vibes reveal */
  gsap.from(".vibe", { y: 120, opacity: 0, duration: 1.3, stagger: 0.15, ease: "expo.out", scrollTrigger: { trigger: ".vibes-split", start: "top 80%" } });

  /* scenes list */
  gsap.from(".scene-list li", { y: 40, opacity: 0, duration: 0.9, stagger: 0.05, ease: "power3.out", scrollTrigger: { trigger: ".scene-list", start: "top 80%" } });

  /* ---------- horizontal gallery ---------- */
  ScrollTrigger.matchMedia({
    "(min-width: 761px)": () => {
      const track = document.querySelector(".gallery-track");
      const pin = document.querySelector(".gallery-pin");
      const dist = () => track.scrollWidth + document.querySelector(".gallery-head").offsetWidth - innerWidth + 120;
      const tween = gsap.to([track, ".gallery-head"], {
        x: () => -dist(), ease: "none",
        scrollTrigger: { trigger: pin, start: "top top", end: () => "+=" + dist(), pin: true, scrub: 1, invalidateOnRefresh: true },
      });
      gsap.utils.toArray(".g img").forEach((img) => {
        gsap.fromTo(img, { scale: 1.25, filter: "grayscale(1)" }, {
          scale: 1, filter: "grayscale(0)", ease: "none",
          scrollTrigger: { trigger: img, containerAnimation: tween, start: "left right", end: "center center", scrub: true },
        });
      });
    },
  });

  /* booking title */
  gsap.from(".booking-title span", { yPercent: 100, opacity: 0, duration: 1.2, stagger: 0.12, ease: "expo.out", scrollTrigger: { trigger: ".booking-title", start: "top 80%" } });
  gsap.from(".footer-jam", { yPercent: 40, opacity: 0, duration: 1.5, ease: "expo.out", scrollTrigger: { trigger: ".footer", start: "top 90%" } });

  /* marquee skew on scroll velocity */
  const mq = document.querySelector(".marquee-track");
  ScrollTrigger.create({
    onUpdate: (self) => {
      const v = gsap.utils.clamp(-12, 12, self.getVelocity() / 200);
      gsap.to(mq, { skewX: -v, duration: 0.4, ease: "power3.out", overwrite: true });
    },
  });
})();
