/* =====================================================================
   enhance.js — HIGH-END MOTION ENGINE  ·  Mohamed Uvaish V
   Additive layer on top of main.js. Powers:
     • Three.js interactive 3D hero (wireframe icosahedron + particle
       constellation, mouse-reactive, scroll-parallaxed)
     • GSAP + ScrollTrigger reveals, parallax, marquee velocity-skew
     • Magnetic buttons, 3D tilt cards, animated count-up stats
     • Scroll progress bar, scroll-to-top FAB, cursor trail
   Everything feature-detects and respects prefers-reduced-motion.
   ===================================================================== */
(function () {
  "use strict";

  var REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var FINE_POINTER = window.matchMedia("(hover:hover) and (pointer:fine)").matches;
  var LOW_POWER = REDUCED || window.matchMedia("(max-width: 900px)").matches ||
      (navigator.deviceMemory && navigator.deviceMemory < 4) ||
      (navigator.hardwareConcurrency && navigator.hardwareConcurrency < 4);
  var lerp = function (a, b, n) { return (1 - n) * a + n * b; };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  /* ===================================================================
     1. THREE.JS — INTERACTIVE 3D HERO
     =================================================================== */
  function initWebGL() {
    var canvas = document.getElementById("webgl-hero");
    if (!canvas || !window.THREE || LOW_POWER) return;
    var isSmall = window.innerWidth < 760;        // lighter geometry on phones

    // bail gracefully if WebGL is unavailable
    try {
      var test = document.createElement("canvas");
      if (!(test.getContext("webgl") || test.getContext("experimental-webgl"))) return;
    } catch (e) { return; }

    var THREE = window.THREE;
    var renderer, scene, camera, group, cage, shell, dust;
    var w = canvas.clientWidth || window.innerWidth;
    var h = canvas.clientHeight || window.innerHeight;
    var pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    var running = true, raf = null;
    var scrollBoost = 0, lastScroll = window.pageYOffset;
    var INK = 0x12110c, PINK_DEEP = 0xcf5dab, PINK = 0xf6bbd4;

    renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSmall ? 1.6 : 2));
    renderer.setSize(w, h, false);

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(52, w / h, 0.1, 100);
    camera.position.set(0, 0, 22);

    group = new THREE.Group();
    group.position.x = 0;                // centered in the showcase card
    scene.add(group);

    var SHELL_R = 3.6;                    // base radius of the orb

    /* --- a) crisp wireframe "gem" core (glows on the dark card) --- */
    var cageGeo = new THREE.IcosahedronGeometry(SHELL_R * 1.12, 1);
    cage = new THREE.LineSegments(
      new THREE.WireframeGeometry(cageGeo),
      new THREE.LineBasicMaterial({ color: PINK, transparent: true, opacity: 0.30 })
    );
    group.add(cage);

    /* --- b) breathing particle shell (distorts along normals over time) --- */
    var shellGeo = new THREE.IcosahedronGeometry(SHELL_R, isSmall ? 2 : 4);   // lighter on phones
    var basePos = shellGeo.attributes.position.array.slice(0);
    var count = basePos.length / 3;
    var dirs = new Float32Array(basePos.length);            // unit directions
    for (var i = 0; i < count; i++) {
      var x = basePos[i * 3], y = basePos[i * 3 + 1], z = basePos[i * 3 + 2];
      var r = Math.sqrt(x * x + y * y + z * z) || 1;
      dirs[i * 3] = x / r; dirs[i * 3 + 1] = y / r; dirs[i * 3 + 2] = z / r;
    }
    shell = new THREE.Points(
      shellGeo,
      new THREE.PointsMaterial({ color: PINK_DEEP, size: 0.055, transparent: true, opacity: 0.85, sizeAttenuation: true })
    );
    group.add(shell);

    /* --- a2) delicate orbital rings (gives the core a "designed model" feel) --- */
    var rings = [];
    function makeRing(r, tilt, color, op) {
      var m = new THREE.Mesh(
        new THREE.TorusGeometry(r, 0.014, 8, 140),
        new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: op })
      );
      m.rotation.x = tilt;
      group.add(m); rings.push(m);
      return m;
    }
    makeRing(SHELL_R * 1.55, Math.PI * 0.42, PINK_DEEP, 0.6);
    makeRing(SHELL_R * 1.9, Math.PI * 0.62, 0xf2f2f2, 0.22);

    /* --- c) outer drifting constellation (depth + parallax) --- */
    var DUST = 260;
    var dustGeo = new THREE.BufferGeometry();
    var dp = new Float32Array(DUST * 3);
    for (var d = 0; d < DUST; d++) {
      var rad = 7 + Math.random() * 10;
      var th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
      dp[d * 3] = rad * Math.sin(ph) * Math.cos(th);
      dp[d * 3 + 1] = rad * Math.sin(ph) * Math.sin(th);
      dp[d * 3 + 2] = rad * Math.cos(ph);
    }
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dp, 3));
    dust = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({ color: PINK, size: 0.05, transparent: true, opacity: 0.4 })
    );
    scene.add(dust);

    /* cheap smooth pseudo-noise */
    function noise(x, y, z, t) {
      return Math.sin(x * 1.4 + t) * 0.5 +
             Math.sin(y * 1.7 + t * 1.3) * 0.32 +
             Math.sin(z * 1.1 + t * 0.7) * 0.4 +
             Math.sin((x + y + z) * 0.8 + t * 1.6) * 0.26;
    }

    var posAttr = shellGeo.attributes.position;
    var t0 = performance.now();

    function frame() {
      if (!running) return;
      var t = (performance.now() - t0) * 0.001;

      // distort the particle shell
      var amp = 0.42, baseR = SHELL_R;
      var arr = posAttr.array;
      for (var k = 0; k < count; k++) {
        var dx = dirs[k * 3], dy = dirs[k * 3 + 1], dz = dirs[k * 3 + 2];
        var n = noise(dx * 2.2, dy * 2.2, dz * 2.2, t);
        var rr = baseR + n * amp;
        arr[k * 3] = dx * rr; arr[k * 3 + 1] = dy * rr; arr[k * 3 + 2] = dz * rr;
      }
      posAttr.needsUpdate = true;

      // ease pointer + apply parallax rotation
      pointer.x = lerp(pointer.x, pointer.tx, 0.06);
      pointer.y = lerp(pointer.y, pointer.ty, 0.06);
      group.rotation.y += 0.0016 + pointer.x * 0.01 + scrollBoost;
      scrollBoost *= 0.9;                                   // decay the scroll-spin momentum
      group.rotation.x = lerp(group.rotation.x, pointer.y * 0.35, 0.05);
      cage.rotation.z += 0.0008;
      var pulse = 1 + Math.sin(t * 0.9) * 0.03;
      cage.scale.setScalar(pulse);
      if (rings[0]) { rings[0].rotation.z += 0.006; rings[0].rotation.y += 0.002; }
      if (rings[1]) { rings[1].rotation.z -= 0.004; rings[1].rotation.x = Math.PI * 0.62 + Math.sin(t * 0.5) * 0.15; }
      dust.rotation.y -= 0.0006;
      dust.rotation.x += 0.0002;

      renderer.render(scene, camera);
      raf = requestAnimationFrame(frame);
    }

    function resize() {
      w = canvas.clientWidth; h = canvas.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h; camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    }

    // pointer drives parallax (whole window so it feels alive)
    window.addEventListener("mousemove", function (e) {
      pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.ty = -((e.clientY / window.innerHeight) * 2 - 1);
    }, { passive: true });

    window.addEventListener("resize", resize, { passive: true });
    document.addEventListener("visibilitychange", function () {
      running = !document.hidden;
      if (running && !raf) frame(); else if (!running) { cancelAnimationFrame(raf); raf = null; }
    });

    // pause render + fade canvas once the hero scrolls away (saves battery)
    var hero = document.querySelector(".hero");
    if (hero && "IntersectionObserver" in window) {
      new IntersectionObserver(function (es) {
        es.forEach(function (en) {
          if (en.isIntersecting) { if (!raf && !document.hidden) { running = true; frame(); } }
          else { running = false; cancelAnimationFrame(raf); raf = null; }
        });
      }, { threshold: 0 }).observe(hero);
    }

    // feed scroll velocity into the orb's spin (momentum)
    window.addEventListener("scroll", function () {
      var y = window.pageYOffset;
      scrollBoost += (y - lastScroll) * 0.00018;
      scrollBoost = clamp(scrollBoost, -0.08, 0.08);
      lastScroll = y;
    }, { passive: true });

    resize();
    frame();
  }

  /* ===================================================================
     2. HERO HEADLINE — split into chars for a staggered reveal
     =================================================================== */
  function splitHeadline() {
    var h1 = document.querySelector(".t-hero");
    if (!h1 || REDUCED) return [];
    var chars = [];
    var lines = h1.querySelectorAll("span");
    var idx = 0;
    lines.forEach(function (line) {
      var text = line.textContent;
      line.textContent = "";
      text.split("").forEach(function (ch) {
        var s = document.createElement("span");
        s.className = "char";
        s.style.transitionDelay = (idx * 0.03) + "s";   // per-char stagger (CSS-driven)
        idx++;
        s.textContent = ch === " " ? " " : ch;
        line.appendChild(s);
        chars.push(s);
      });
    });
    h1.classList.add("split-head");                      // arms the CSS reveal
    return chars;
  }

  // Reveal is pure CSS (compositor transition) so it can never freeze blank.
  function revealHeadline() {
    var h1 = document.querySelector(".t-hero.split-head");
    if (!h1) return;
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { h1.classList.add("is-in"); });
    });
    setTimeout(function () { h1.classList.add("is-in"); }, 1500); // failsafe
  }

  /* ===================================================================
     3. GSAP — reveals, parallax, marquee skew, counters
     =================================================================== */
  function initGSAP(headlineChars) {
    var gsap = window.gsap;
    if (!gsap) { runCounters(null); return; }
    var hasST = !!window.ScrollTrigger;
    if (hasST) gsap.registerPlugin(window.ScrollTrigger);
    document.documentElement.classList.add("reveal-ready");

    if (!hasST) { runCounters(gsap); return; }
    var ST = window.ScrollTrigger;

    if (LOW_POWER) {
      gsap.utils.toArray("[data-anim='reveal']").forEach(function (el) {
        el.style.opacity = 1;
        el.style.transform = "none";
      });
      gsap.utils.toArray("[data-anim='stagger']").forEach(function (group) {
        Array.prototype.forEach.call(group.children, function (child) {
          child.style.opacity = 1;
          child.style.transform = "none";
        });
      });
      runCounters(gsap);
      setTimeout(function () { ST.refresh(); }, 1600);
      window.addEventListener("load", function () { ST.refresh(); });
      return;
    }

    /* --- generic scroll reveals for tagged blocks --- */
    if (!REDUCED) {
      gsap.utils.toArray("[data-anim='reveal']").forEach(function (el) {
        gsap.from(el, {
          y: 60, opacity: 0, duration: 1, ease: "power3.out",
          scrollTrigger: { trigger: el, start: "top 85%", once: true }
        });
      });

      // staggered children (e.g. skill chips, project cards row)
      gsap.utils.toArray("[data-anim='stagger']").forEach(function (group) {
        gsap.from(group.children, {
          y: 40, opacity: 0, duration: 0.7, ease: "power3.out", stagger: 0.06,
          scrollTrigger: { trigger: group, start: "top 88%", once: true }
        });
      });

      /* --- parallax on tagged elements --- */
      gsap.utils.toArray("[data-parallax]").forEach(function (el) {
        var depth = parseFloat(el.getAttribute("data-parallax")) || 0.2;
        gsap.to(el, {
          yPercent: -depth * 100, ease: "none",
          scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true }
        });
      });

      /* --- marquee: skew + speed react to scroll velocity --- */
      var mq = document.querySelector(".marquee-track");
      if (mq) {
        var skewSetter = gsap.quickTo(mq, "skewX", { duration: 0.5, ease: "power3" });
        ST.create({
          onUpdate: function (self) {
            var v = clamp(self.getVelocity() / 260, -16, 16);
            skewSetter(v);
          }
        });
      }

    }

    runCounters(gsap);

    // re-measure once fonts/images/sliders settle
    setTimeout(function () { ST.refresh(); }, 1600);
    window.addEventListener("load", function () { ST.refresh(); });
  }

  /* ===================================================================
     4. COUNT-UP STATS  (parses "+40%", "7.8/10", "60+", "−50%" …)
     =================================================================== */
  function parseStat(text) {
    var m = text.match(/\d+(?:\.\d+)?/);
    if (!m) return null;
    var raw = m[0], start = m.index;
    return {
      pre: text.slice(0, start),
      end: parseFloat(raw),
      dec: (raw.split(".")[1] || "").length,
      suf: text.slice(start + raw.length)
    };
  }

  function runCounters(gsap) {
    var nodes = [];
    document.querySelectorAll(".hero-meta .num, .impact-slide:not(.slick-cloned) .impact-num")
      .forEach(function (n) { nodes.push(n); });

    nodes.forEach(function (node) {
      var info = parseStat(node.textContent.trim());
      if (!info) return;
      node.classList.add("counting");
      var original = node.innerHTML;       // keep markup (e.g. <b>%</b> in impact)
      var hasMarkup = /</.test(original);

      function render(v) {
        var num = info.dec ? v.toFixed(info.dec) : Math.round(v).toString();
        if (hasMarkup) {
          // replace only the leading number text node, keep child markup (<b>…</b>)
          node.childNodes[0] && (node.childNodes[0].nodeValue = info.pre + num);
        } else {
          node.textContent = info.pre + num + info.suf;
        }
      }

      function play() {
        if (REDUCED) { render(info.end); return; }
        if (gsap) {
          var obj = { v: 0 };
          gsap.to(obj, { v: info.end, duration: 1.4, ease: "power2.out", onUpdate: function () { render(obj.v); } });
        } else {
          // vanilla rAF fallback
          var t0 = performance.now(), dur = 1400;
          (function step(now) {
            var p = clamp((now - t0) / dur, 0, 1);
            render(info.end * (1 - Math.pow(1 - p, 3)));
            if (p < 1) requestAnimationFrame(step);
          })(t0);
        }
      }

      // trigger when scrolled into view
      if ("IntersectionObserver" in window) {
        var seen = false;
        new IntersectionObserver(function (es, obs) {
          es.forEach(function (en) {
            if (en.isIntersecting && !seen) { seen = true; render(0); play(); node.classList.add("is-counted"); obs.disconnect(); }
          });
        }, { threshold: 0.4 }).observe(node);
      } else { play(); node.classList.add("is-counted"); }
    });
  }

  /* ===================================================================
     5. MAGNETIC ELEMENTS
     =================================================================== */
  function initMagnetic() {
    if (!FINE_POINTER || LOW_POWER) return;
    document.querySelectorAll("[data-magnetic]").forEach(function (el) {
      var strength = parseFloat(el.getAttribute("data-magnetic")) || 0.4;
      var rect = null;
      el.addEventListener("mouseenter", function () { rect = el.getBoundingClientRect(); });
      el.addEventListener("mousemove", function (e) {
        if (!rect) rect = el.getBoundingClientRect();
        var mx = e.clientX - (rect.left + rect.width / 2);
        var my = e.clientY - (rect.top + rect.height / 2);
        el.style.transform = "translate(" + mx * strength + "px," + my * strength + "px)";
      });
      el.addEventListener("mouseleave", function () {
        rect = null;
        el.style.transform = "translate(0,0)";
      });
    });
  }

  /* ===================================================================
     6. 3D TILT CARDS
     =================================================================== */
  function initTilt() {
    if (!FINE_POINTER || LOW_POWER) return;
    var cards = document.querySelectorAll(".impact-card, .sw-left, .sw-right");
    cards.forEach(function (card) {
      card.classList.add("tilt");
      // give inner content depth-pop
      var depthTargets = card.querySelectorAll(".impact-num, .impact-label, .sw-visual-title, .sw-index, .term-mock, .soon-card, .sw-stat-val");
      depthTargets.forEach(function (t) { t.setAttribute("data-tilt-depth", ""); });

      var rect = null, frameQueued = false, lastE = null, MAX = 9;
      function apply() {
        frameQueued = false;
        if (!rect || !lastE) return;
        var px = (lastE.clientX - rect.left) / rect.width;
        var py = (lastE.clientY - rect.top) / rect.height;
        var ry = (px - 0.5) * (MAX * 2);
        var rx = (0.5 - py) * (MAX * 2);
        card.style.transform = "perspective(1000px) rotateX(" + rx + "deg) rotateY(" + ry + "deg)";
        card.style.setProperty("--mx", (px * 100) + "%");
        card.style.setProperty("--my", (py * 100) + "%");
      }
      card.addEventListener("mouseenter", function () {
        rect = card.getBoundingClientRect();
        card.classList.add("is-tilting");
      });
      card.addEventListener("mousemove", function (e) {
        lastE = e;
        if (!frameQueued) { frameQueued = true; requestAnimationFrame(apply); }
      });
      card.addEventListener("mouseleave", function () {
        rect = null; lastE = null;
        card.classList.remove("is-tilting");
        card.style.transform = "perspective(1000px) rotateX(0) rotateY(0)";
      });
    });
  }

  /* ===================================================================
     7. SCROLL PROGRESS BAR
     =================================================================== */
  function initScrollProgress() {
    var bar = document.getElementById("scroll-progress");
    if (!bar) return;
    var ticking = false;
    function update() {
      ticking = false;
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var p = max > 0 ? window.pageYOffset / max : 0;
      bar.style.transform = "scaleX(" + clamp(p, 0, 1) + ")";
    }
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
  }

  /* ===================================================================
     8. SCROLL-TO-TOP FAB
     =================================================================== */
  function initToTop() {
    var btn = document.getElementById("to-top");
    if (!btn) return;
    function update() {
      btn.classList.toggle("show", window.pageYOffset > window.innerHeight * 0.6);
    }
    btn.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: REDUCED ? "auto" : "smooth" });
    });
    window.addEventListener("scroll", update, { passive: true });
    update();
  }

  /* ===================================================================
     9. CURSOR TRAILING DOT (companion to the existing #cursor)
     =================================================================== */
  function initCursorTrail() {
    if (!FINE_POINTER || LOW_POWER) return;
    var dot = document.getElementById("cursor-trail");
    if (!dot) return;
    var x = window.innerWidth / 2, y = window.innerHeight / 2, tx = x, ty = y, shown = false;
    window.addEventListener("mousemove", function (e) {
      tx = e.clientX; ty = e.clientY;
      if (!shown) { dot.classList.add("show"); shown = true; }
      var under = document.elementFromPoint(e.clientX, e.clientY);
      dot.classList.toggle("on-dark", !!(under && (under.closest(".dark-bg") || under.closest(".footer") ||
        under.closest("#nav") || under.closest(".preview-slides") || under.closest(".pc-visual:not(.v-ph)"))));
    }, { passive: true });
    (function loop() {
      x = lerp(x, tx, 0.18); y = lerp(y, ty, 0.18);
      dot.style.left = x + "px"; dot.style.top = y + "px";
      requestAnimationFrame(loop);
    })();
  }

  /* ===================================================================
     10. PRELOADER — live 0→100 counter (drives the bar + number)
     =================================================================== */
  function initPreloader() {
    var num = document.getElementById("load-num");
    var bar = document.querySelector("#loading-screen .loader-bar");
    var fill = document.querySelector("#loading-screen .ld-name-fill");
    if (!num) return;
    var hideScheduled = false;
    function scheduleHide() {
      if (hideScheduled) return; hideScheduled = true;
      var ls = document.getElementById("loading-screen");
      setTimeout(function () {
        if (ls) ls.classList.add("hidden");
        try { document.body.classList.add("show-edge-el"); } catch (e) {}
      }, 120);
    }
    function paint(v) {
      num.textContent = v;
      if (bar) bar.style.width = v + "%";
      if (fill) fill.style.setProperty("--p", v + "%");   // name fills in sync
      if (v >= 100) scheduleHide();
    }
    if (LOW_POWER) { paint(100); return; }
    var start = null, dur = 1850;
    (function tick(now) {
      if (start === null) start = now;
      var p = Math.min((now - start) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 2.2);
      paint(Math.round(eased * 100));
      if (p < 1) requestAnimationFrame(tick);
      else { paint(100); }
    })(performance.now());
  }

  /* ===================================================================
     11. LENIS — buttery smooth scroll (desktop, motion-on only)
     =================================================================== */
  function initLenis() {
    if (!window.Lenis || LOW_POWER || !FINE_POINTER) return;
    var lenis = new window.Lenis({
      duration: 1.1,
      easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); },
      smoothWheel: true, wheelMultiplier: 1, touchMultiplier: 1.6
    });
    window.__lenis = lenis;

    if (window.gsap && window.ScrollTrigger) {
      lenis.on("scroll", window.ScrollTrigger.update);
      window.gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
      window.gsap.ticker.lagSmoothing(0);
    } else {
      (function raf(t) { lenis.raf(t); requestAnimationFrame(raf); })();
    }
  }

  /* ===================================================================
     12. PROCESS ACCORDION — click a panel to open it (touch / persistent)
     =================================================================== */
  function initProcess() {
    var panels = document.querySelectorAll(".proc-panel");
    if (!panels.length) return;
    panels.forEach(function (p) {
      p.addEventListener("click", function () {
        panels.forEach(function (x) { x.classList.remove("is-open"); });
        p.classList.add("is-open");
      });
    });
  }

  /* ===================================================================
     13. HERO PORTRAIT — subtle 3D tilt + floating seal parallax
     =================================================================== */
  function initPortrait() {
    if (!FINE_POINTER || LOW_POWER) return;
    var fig = document.querySelector(".hero-figure");
    var hero = document.querySelector(".hero");
    if (!fig || !hero) return;
    var card = fig.querySelector(".hf-card");
    var echo = fig.querySelector(".hf-echo");
    var seal = fig.querySelector(".hf-seal");
    var chip = fig.querySelector(".hf-chip");
    var raf = null, tx = 0, ty = 0, cx = 0, cy = 0;

    function loop() {
      cx += (tx - cx) * 0.1; cy += (ty - cy) * 0.1;
      if (card) card.style.transform = "perspective(1200px) rotateY(" + (cx * 4).toFixed(2) + "deg) rotateX(" + (-cy * 4).toFixed(2) + "deg)";
      if (echo) echo.style.transform = "rotate(3deg) translate(" + (cx * -16).toFixed(1) + "px," + (cy * -12).toFixed(1) + "px)";
      if (seal) seal.style.transform = "translate(" + (cx * 16).toFixed(1) + "px," + (cy * 16).toFixed(1) + "px)";
      if (chip) chip.style.transform = "translate(" + (cx * -20).toFixed(1) + "px," + (cy * -14).toFixed(1) + "px)";
      if (Math.abs(tx - cx) > 0.002 || Math.abs(ty - cy) > 0.002) { raf = requestAnimationFrame(loop); }
      else {
        raf = null;
        if (tx === 0 && ty === 0) {
          if (card) card.style.transform = "";
          if (echo) echo.style.transform = "rotate(3deg)";
          if (seal) seal.style.transform = "";
          if (chip) chip.style.transform = "";
        }
      }
    }
    hero.addEventListener("mousemove", function (e) {
      var r = fig.getBoundingClientRect();
      tx = clamp((e.clientX - (r.left + r.width / 2)) / (r.width / 2), -1.3, 1.3);
      ty = clamp((e.clientY - (r.top + r.height / 2)) / (r.height / 2), -1.3, 1.3);
      if (!raf) raf = requestAnimationFrame(loop);
    }, { passive: true });
    hero.addEventListener("mouseleave", function () {
      tx = 0; ty = 0; if (!raf) raf = requestAnimationFrame(loop);
    });
  }

  /* ===================================================================
     14. SECTION HEADING REVEAL — mask-wipe the first time each scrolls in
     (armed only via JS: a no-JS page always shows headings, never hidden)
     =================================================================== */
  function initHeadingReveal() {
    var heads = document.querySelectorAll(".h-mask");
    if (!heads.length || REDUCED) return;
    if (!("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function (es, obs) {
      es.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("h-in"); obs.unobserve(en.target); }
      });
    }, { threshold: 0.4 });
    heads.forEach(function (h) {
      h.classList.add("h-armed");
      io.observe(h);
    });
  }

  /* ===================================================================
     15. PROMO FRAME — curtain-wipe entrance (armed only via JS)
     =================================================================== */
  function initPromoReveal() {
    var panel = document.querySelector(".promo-panel");
    var el = document.querySelector(".promo-frame");
    if (!panel || !el || REDUCED) return;
    if (!("IntersectionObserver" in window)) return;
    el.classList.add("pf-armed");
    // watch the parent panel, not the clipped frame itself — clip-path throws off the intersection ratio
    new IntersectionObserver(function (es, obs) {
      es.forEach(function (en) {
        if (en.isIntersecting) {
          requestAnimationFrame(function () { el.classList.add("pf-in"); });
          obs.disconnect();
        }
      });
    }, { threshold: 0.25 }).observe(panel);
  }

  /* ===================================================================
     BOOT
     =================================================================== */
  function boot() {
    var chars = splitHeadline();
    revealHeadline();          // CSS-driven, robust
    initPreloader();
    initLenis();
    initGSAP(chars);
    initWebGL();
    initMagnetic();
    initTilt();
    initProcess();
    initPortrait();
    initScrollProgress();
    initToTop();
    initCursorTrail();
    initHeadingReveal();
    initPromoReveal();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
