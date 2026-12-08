/* ============================================================
   MUSIC / HUMAN ENGINEERING — PRESENTATION DECK CONTROLLER
   ------------------------------------------------------------
   Turns the editorial microsite into a 13-slide, full-screen,
   keyboard-driven exhibition. Every Space press runs a different,
   layered GSAP transition; no scrolling is required.

   Scroll mode is still available through the header toggle.
   ============================================================ */

(function () {
  "use strict";

  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };

  var root = document.documentElement;
  var EX = window.__exhibition || {};
  var hasGSAP = !!window.gsap;
  var reduceMotion = !!EX.reduceMotion;

  /* ---- the deck: 13 self-contained screens ---- */
  var SLIDES = [
    { sel: "#opening",                  chapter: "GENESIS" },
    { sel: "#record",                   chapter: "THE RECORD" },
    { sel: "#signal",                   chapter: "SIGNAL" },
    { sel: "[data-deck='a']",           chapter: "SIDE A" },
    { sel: "[data-deck='b']",           chapter: "SIDE B" },
    { sel: ".film--one",                chapter: "IMAGE / I" },
    { sel: ".film--two",                chapter: "IMAGE / II" },
    { sel: "#interstitial-taylorism",   chapter: "INTERVAL — SYSTEM" },
    { sel: "#taylorism",                chapter: "THE SYSTEM" },
    { sel: "#interstitial-culture",     chapter: "INTERVAL — MEANING" },
    { sel: "#culture",                  chapter: "CULTURE" },
    { sel: "#conclusion",               chapter: "CONCLUSION" },
    { sel: "#outro",                    chapter: "SOURCES" }
  ];

  var VARIANTS = ["goldSweep", "irisFlash", "sliceGrid", "flip3D", "curtainWipe", "zoomBlur", "tunnel"];

  var slides = [];
  var index = 0;
  var busy = false;
  var inPresentation = root.classList.contains("presentation");
  var setupDone = false;
  var bound = false;
  var fullscreenAsked = false;
  var activeTL = null;
  var activeEntrance = null;
  var idleTweens = [];

  /* transition layer elements */
  var elGold   = $(".curtain--gold");
  var elDark   = $(".curtain--dark");
  var elIris   = $(".curtain--iris");
  var elFlash  = $(".flash-panel");
  var elGrid   = $(".slice-grid");
  var elSlices = $$(".slice-grid i");

  /* particle field */
  var pCanvas = $("#particles");
  var pctx = pCanvas ? pCanvas.getContext("2d") : null;
  var particles = [];
  var pW = 0, pH = 0, pBoost = 0, pRunning = false;

  /* ---------------------------------------------------------
     UTILITIES
     --------------------------------------------------------- */
  function pad(n) { return (n < 10 ? "0" : "") + n; }

  function setAlpha(el, on) {
    if (!el) return;
    if (hasGSAP) gsap.set(el, { autoAlpha: on ? 1 : 0 });
    else { el.style.opacity = on ? "1" : "0"; el.style.visibility = on ? "visible" : "hidden"; }
  }

  function showOnly(target) {
    slides.forEach(function (s) { setAlpha(s, s === target); });
  }

  function afterReady(cb) {
    var done = false;
    function go() { if (done) return; done = true; cb(); }
    if (!root.classList.contains("is-loading")) { go(); return; }
    window.addEventListener("exhibition:ready", go, { once: true });
    setTimeout(go, 4000); // safety net if the intro never signals
  }

  /* ---------------------------------------------------------
     SETUP / UI
     --------------------------------------------------------- */
  function addSlideClasses() {
    slides.forEach(function (s) { if (s) s.classList.add("slide"); });
  }

  function ensureSetup() {
    if (setupDone) return;
    setupDone = true;

    slides = SLIDES.map(function (item) { return $(item.sel); }).filter(Boolean);
    addSlideClasses();

    var total = $("#deck-total");
    if (total) total.textContent = "/ " + pad(slides.length);

    var progress = $("#deck-progress");
    if (progress) {
      progress.innerHTML = "";
      slides.forEach(function () { progress.appendChild(document.createElement("i")); });
    }

    bindEvents();
    setActiveMeta();
  }

  function setActiveMeta() {
    var cur = $("#deck-current");
    var chap = $("#deck-chapter");
    if (cur) cur.textContent = pad(index + 1);
    if (chap && SLIDES[index]) chap.textContent = SLIDES[index].chapter;

    var bars = $$("#deck-progress i");
    bars.forEach(function (bar, i) {
      bar.classList.toggle("is-done", i < index);
      bar.classList.toggle("is-current", i === index);
    });

    window.__deckActive = slides[index] || null;
  }

  function updateModeLabel() {
    var btn = $("#mode-toggle");
    if (!btn) return;
    btn.textContent = inPresentation ? "SCROLL MODE" : "PRESENT MODE";
    btn.setAttribute("aria-label", inPresentation
      ? "Switch to scrolling website"
      : "Switch to full-screen presentation");
  }

  /* ---------------------------------------------------------
     MEDIA — only the visible slide's films/audio are active
     --------------------------------------------------------- */
  function slideVideos(slide) { return $$("video[data-src]", slide); }

  function deactivateSlide(slide) {
    if (!slide) return;
    slideVideos(slide).forEach(function (v) { v._visible = false; try { v.pause(); } catch (e) {} });
    $$("audio", slide).forEach(function (a) { try { a.pause(); } catch (e) {} });
  }

  function activateMedia(slide) {
    slides.forEach(function (s) { if (s !== slide) deactivateSlide(s); });
    slideVideos(slide).forEach(function (v) {
      v._visible = true;
      if (!v.getAttribute("src") && v.dataset.src) {
        v.setAttribute("src", v.dataset.src);
        try { v.load(); } catch (e) {}
      }
      if (typeof v._tryPlay === "function") v._tryPlay();
      else { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    });
  }

  /* ---------------------------------------------------------
     ENTRANCE ANIMATIONS — choreographed per slide type
     --------------------------------------------------------- */
  function clearIdle() {
    idleTweens.forEach(function (t) { if (t && t.kill) t.kill(); });
    idleTweens = [];
  }

  function addIdle(slide) {
    if (!hasGSAP || reduceMotion || !slide) return;
    var ticker = $$(".signal-ticker span", slide);
    if (ticker.length) idleTweens.push(gsap.to(ticker, { xPercent: -100, duration: 26, repeat: -1, ease: "none" }));

    var year = $(".year-ghost", slide);
    if (year) idleTweens.push(gsap.to(year, { xPercent: 18, y: -24, duration: 9, repeat: -1, yoyo: true, ease: "sine.inOut" }));

    var light = $(".ambient-light", slide);
    if (light) idleTweens.push(gsap.to(light, { xPercent: -30, yPercent: 35, duration: 12, repeat: -1, yoyo: true, ease: "sine.inOut" }));

    $$("video", slide).forEach(function (v) {
      idleTweens.push(gsap.to(v, { scale: 1.035, duration: 9, repeat: -1, yoyo: true, ease: "sine.inOut" }));
    });

    $$(".culture-halo, .interstitial__grid", slide).forEach(function (h) {
      idleTweens.push(gsap.to(h, { rotation: 6, scale: 1.06, duration: 16, repeat: -1, yoyo: true, ease: "sine.inOut", transformOrigin: "50% 50%" }));
    });
  }

  function revealInstant(slide) {
    var els = $$(".eyebrow, .display, .lede, .question, p, figure, .case, .film__media, .film__badge, .deck__vinyl, .deck__body > *, .collage__item, .kinetic-word span, .interstitial__label, .interstitial__foot span, .sources-col, .credit-card, .outro-sign > *", slide);
    if (hasGSAP) gsap.set(els, { opacity: 1, y: 0, x: 0, scale: 1, rotation: 0, rotateX: 0, yPercent: 0, filter: "none" });
    else els.forEach(function (e) { e.style.opacity = "1"; });
  }

  function runEntrance(slide) {
    if (activeEntrance) { activeEntrance.kill(); activeEntrance = null; }
    clearIdle();
    if (!slide) return;

    if (!hasGSAP || reduceMotion) { revealInstant(slide); return; }

    var tl = gsap.timeline({ defaults: { ease: "power3.out" } });
    activeEntrance = tl;

    /* kinetic interstitial slides get their own bespoke sequence */
    if (slide.classList.contains("interstitial")) {
      var letters = $$(".kinetic-word span", slide);
      var grid = $(".interstitial__grid", slide);
      var halo = $(".culture-halo", slide);
      var sweep = $(".interstitial__sweep", slide);
      var label = $("[data-int-label]", slide);
      var foot = $$(".interstitial__foot span", slide);

      if (grid) tl.fromTo(grid, { opacity: 0, scale: 0.78 }, { opacity: 0.55, scale: 1, duration: 1.2 }, 0);
      if (halo) tl.fromTo(halo, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 1.4 }, 0);
      if (label) tl.fromTo(label, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.6 }, 0.12);
      tl.fromTo(letters,
        { opacity: 0, yPercent: 72, rotateX: -82, filter: "blur(9px)" },
        { opacity: 1, yPercent: 0, rotateX: 0, filter: "blur(0px)", duration: 0.9, stagger: 0.065 },
        0.2);
      if (sweep) tl.fromTo(sweep, { x: "-55vw" }, { x: "135vw", duration: 1.15, ease: "power2.inOut" }, 0.32);
      if (foot.length) tl.fromTo(foot, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.5, stagger: 0.09 }, 0.8);
      addIdle(slide);
      return;
    }

    /* editorial slides: dedupe a choreographed list of reveal targets */
    var groups = [
      ".eyebrow", ".display", ".lede", ".question",
      ".signal-columns p", ".signal-thesis", ".archive-copy p", ".archive-figure",
      ".film__media", ".film__badge", ".film__copy > *",
      ".deck__vinyl", ".deck__body > *",
      ".system-head > *", ".system-copy p", ".case", ".system-coda",
      ".culture-copy > *",
      ".conclusion-title > *", ".conclusion-copy > *", ".collage__item",
      ".outro-head > *", ".sources-col", ".credit-card", ".outro-sign > *"
    ];
    var targets = [];
    groups.forEach(function (sel) {
      $$(sel, slide).forEach(function (el) { if (targets.indexOf(el) < 0) targets.push(el); });
    });
    if (!targets.length) targets = Array.prototype.slice.call(slide.children);

    targets.forEach(function (el, i) {
      var media = !!el.matches(".film__media, .deck__vinyl, .archive-figure, .collage__item");
      var from = media
        ? { opacity: 0, scale: 0.92, x: i % 2 ? 46 : -46, filter: "blur(8px)" }
        : { opacity: 0, y: 42, filter: "blur(4px)" };
      tl.fromTo(el, from, {
        opacity: 1, scale: 1, x: 0, y: 0, filter: "blur(0px)",
        duration: media ? 1.05 : 0.78
      }, i * (media ? 0.085 : 0.042));
    });

    /* turntables snap into place with a little elastic overshoot */
    var vinyl = $(".deck__vinyl", slide);
    if (vinyl) tl.fromTo(vinyl, { rotation: -26 }, { rotation: 0, duration: 1.5, ease: "elastic.out(1,0.65)" }, 0.1);

    addIdle(slide);
  }

  /* ---------------------------------------------------------
     TRANSITION ENGINE — seven distinct, layered wipes
     --------------------------------------------------------- */
  function resetParts(from, to) {
    if (!hasGSAP) return;
    if (elGold) gsap.set(elGold, { opacity: 0, xPercent: 0, yPercent: 0, clipPath: "polygon(0% 0%,100% 0%,100% 100%,0% 100%)" });
    if (elDark) gsap.set(elDark, { opacity: 0, clipPath: "inset(0% 0% 0% 0%)", xPercent: 0 });
    if (elIris) gsap.set(elIris, { opacity: 0, clipPath: "circle(0% at 50% 50%)" });
    if (elFlash) gsap.set(elFlash, { opacity: 0, scale: 1 });
    if (elGrid) gsap.set(elGrid, { opacity: 1 });
    if (elSlices.length) gsap.set(elSlices, { scaleY: 0, transformOrigin: "top center" });
    if (from && to) gsap.set([from, to], { transformPerspective: 1300 });
  }

  function cleanParts() {
    if (!hasGSAP) return;
    [elGold, elDark, elIris, elFlash, elGrid].forEach(function (el) { if (el) gsap.set(el, { clearProps: "all", opacity: 0 }); });
    if (elSlices.length) gsap.set(elSlices, { clearProps: "all", scaleY: 0 });
  }

  function pickVariant(prev) { return VARIANTS[prev % VARIANTS.length]; }

  function buildTransition(kind, from, to, dir) {
    var tl = gsap.timeline();
    var S = 0.55;                 // seconds until the screen is covered
    var sign = dir >= 0 ? 1 : -1;
    var FULL = "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)";
    var gStart = dir >= 0
      ? "polygon(-30% 0%, 0% 0%, -10% 100%, -40% 100%)"
      : "polygon(100% 0%, 130% 0%, 120% 100%, 90% 100%)";
    var gExit = dir >= 0
      ? "polygon(110% 0%, 140% 0%, 130% 100%, 100% 100%)"
      : "polygon(-40% 0%, -10% 0%, 0% 100%, -30% 100%)";
    var dCover = dir >= 0 ? "inset(0% 100% 0% 0%)" : "inset(0% 0% 0% 100%)";
    var dExit = dir >= 0 ? "inset(0% 0% 0% 100%)" : "inset(0% 100% 0% 0%)";

    resetParts(from, to);

    switch (kind) {
      case "goldSweep":
        tl.set(elGold, { opacity: 1, clipPath: gStart }, 0)
          .set(to, { scale: 1.09, filter: "blur(9px)" }, 0)
          .to(elGold, { clipPath: FULL, duration: S, ease: "power4.inOut" }, 0)
          .to(from, { scale: 1.06, rotationY: sign * -10, filter: "blur(7px)", duration: S, ease: "power2.in" }, 0)
          .call(commitSwap, [from, to], S)
          .set(elGold, { clipPath: FULL }, S)
          .to(elGold, { clipPath: gExit, duration: S * 0.95, ease: "power4.inOut" }, S)
          .to(to, { scale: 1, filter: "blur(0px)", duration: S * 1.2, ease: "power3.out" }, S);
        break;

      case "irisFlash":
        tl.set(elIris, { opacity: 1, clipPath: "circle(0% at 50% 50%)" }, 0)
          .set(to, { scale: 0.86, filter: "blur(12px)", rotation: sign * 5 }, 0)
          .to(elIris, { clipPath: "circle(150% at 50% 50%)", duration: S, ease: "power4.inOut" }, 0)
          .to(from, { scale: 1.12, filter: "blur(11px)", duration: S, ease: "power2.in" }, 0)
          .to(elFlash, { opacity: 0.95, duration: 0.16, ease: "power4.out" }, 0.02)
          .to(elFlash, { opacity: 0, duration: 0.4 }, 0.2)
          .call(commitSwap, [from, to], S)
          .to(elIris, { clipPath: "circle(0% at 50% 50%)", duration: S, ease: "power4.inOut" }, S)
          .to(to, { scale: 1, filter: "blur(0px)", rotation: 0, duration: S * 1.25, ease: "expo.out" }, S)
          .to(elFlash, { opacity: 0.6, duration: 0.07 }, S)
          .to(elFlash, { opacity: 0, duration: 0.55 }, S + 0.08);
        break;

      case "sliceGrid":
        tl.set(elGrid, { opacity: 1 }, 0)
          .set(to, { scale: 1.07, y: -22 }, 0)
          .fromTo(elSlices, { scaleY: 0, transformOrigin: "top center" },
            { scaleY: 1, duration: 0.42, stagger: 0.055, ease: "power3.in" }, 0)
          .to(from, { scale: 0.94, y: 26, filter: "blur(5px)", duration: S, ease: "power2.in" }, 0)
          .call(commitSwap, [from, to], 0.62)
          .set(elSlices, { transformOrigin: "bottom center" }, 0.63)
          .to(elSlices, { scaleY: 0, duration: 0.46, stagger: 0.05, ease: "power3.inOut" }, 0.64)
          .to(to, { scale: 1, y: 0, filter: "blur(0px)", duration: 0.72, ease: "power3.out" }, 0.64)
          .to(elGrid, { opacity: 0, duration: 0.01 }, 1.12);
        break;

      case "flip3D":
        tl.set(elDark, { opacity: 1 }, 0)
          .set(to, { rotationY: sign * 92, scale: 0.86, filter: "blur(9px)" }, 0)
          .to(from, { rotationY: sign * -94, scale: 0.86, filter: "blur(7px)", duration: S, ease: "power3.in" }, 0)
          .to(elFlash, { opacity: 0.55, duration: 0.08 }, 0.45)
          .to(elFlash, { opacity: 0, duration: 0.32 }, 0.55)
          .call(commitSwap, [from, to], S)
          .to(to, { rotationY: 0, scale: 1, filter: "blur(0px)", duration: 0.75, ease: "power3.out" }, S)
          .to(elDark, { opacity: 0, duration: 0.55, ease: "power2.out" }, S + 0.05);
        break;

      case "curtainWipe":
        tl.set(elDark, { opacity: 1 }, 0)
          .set(to, { x: sign * 85, filter: "blur(6px)" }, 0)
          .fromTo(elDark, { clipPath: dCover }, { clipPath: "inset(0% 0% 0% 0%)", duration: S, ease: "power4.inOut" }, 0)
          .to(from, { x: sign * -45, opacity: 0.6, duration: S, ease: "power2.in" }, 0)
          .call(commitSwap, [from, to], S)
          .to(elDark, { clipPath: dExit, duration: S * 1.02, ease: "power4.inOut" }, S)
          .to(to, { x: 0, filter: "blur(0px)", duration: 0.72, ease: "power3.out" }, S)
          .to(elDark, { opacity: 0, duration: 0.01 }, S * 2 + 0.02);
        break;

      case "zoomBlur":
        tl.set(to, { scale: 0.72, filter: "blur(16px)" }, 0)
          .to(from, { scale: 1.2, filter: "blur(15px)", duration: S, ease: "power3.in" }, 0)
          .to(elFlash, { opacity: 1, duration: 0.12, ease: "power4.out" }, 0.34)
          .to(elFlash, { opacity: 0, duration: 0.42 }, 0.46)
          .call(commitSwap, [from, to], S)
          .to(to, { scale: 1, filter: "blur(0px)", duration: 0.9, ease: "expo.out" }, S);
        break;

      case "tunnel":
      default:
        tl.set(to, { clipPath: "circle(0% at 50% 50%)", scale: 1.06 }, 0)
          .to(from, { clipPath: "circle(0% at 50% 45%)", scale: 0.9, duration: S, ease: "power3.in" }, 0)
          .to(elFlash, { opacity: 0.5, duration: 0.1 }, 0.4)
          .to(elFlash, { opacity: 0, duration: 0.4 }, 0.5)
          .call(commitSwap, [from, to], S)
          .to(to, { clipPath: "circle(150% at 50% 50%)", scale: 1, duration: 0.7, ease: "power3.inOut" }, S);
        break;
    }
    return tl;
  }

  /* the instant the covering layer hides the outgoing slide */
  function commitSwap(from, to) {
    deactivateSlide(from);
    showOnly(to);
    activateMedia(to);
    runEntrance(to);
    pBoost = 1;
  }

  /* ---------------------------------------------------------
     NAVIGATION
     --------------------------------------------------------- */
  function goTo(next, dir) {
    if (!inPresentation || busy || !slides.length) return;
    if (next < 0) next = slides.length - 1;
    if (next >= slides.length) next = 0;          // wrap for kiosk looping
    if (next === index) return;

    busy = true;
    var from = slides[index];
    var to = slides[next];
    var prev = index;
    index = next;
    setActiveMeta();

    if (!hasGSAP || reduceMotion) {
      cleanParts();
      commitSwap(from, to);
      busy = false;
      return;
    }

    if (activeTL) activeTL.kill();
    activeTL = buildTransition(pickVariant(prev), from, to, dir);
    activeTL.eventCallback("onComplete", function () {
      gsap.set(to, { x: 0, y: 0, scale: 1, rotation: 0, rotationY: 0, yPercent: 0, clipPath: "none", filter: "none" });
      gsap.set(from, { x: 0, y: 0, scale: 1, rotation: 0, rotationY: 0, clipPath: "none", filter: "none" });
      showOnly(to);
      cleanParts();
      activeTL = null;
      busy = false;
    });
  }

  function nav(delta) { goTo(index + delta, delta); }

  /* ---------------------------------------------------------
     PARTICLES — gold dust drifting over the whole deck
     --------------------------------------------------------- */
  function resizeParticles() {
    if (!pCanvas) return;
    pW = pCanvas.width = window.innerWidth;
    pH = pCanvas.height = window.innerHeight;
  }

  function initParticles() {
    if (!pctx || particles.length) return;
    resizeParticles();
    for (var i = 0; i < 70; i++) {
      particles.push({
        x: Math.random() * pW, y: Math.random() * pH,
        r: Math.random() * 1.7 + 0.35,
        vx: (Math.random() - 0.5) * 0.18,
        vy: -Math.random() * 0.26 - 0.045,
        a: Math.random() * 0.45 + 0.12
      });
    }
  }

  function particleLoop() {
    if (!inPresentation || reduceMotion || !pctx) { pRunning = false; return; }
    pctx.clearRect(0, 0, pW, pH);
    pBoost *= 0.94;
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      p.x += p.vx * (1 + pBoost * 3);
      p.y += p.vy * (1 + pBoost * 3);
      if (p.y < -6) { p.y = pH + 6; p.x = Math.random() * pW; }
      if (p.x < -6) p.x = pW + 6;
      if (p.x > pW + 6) p.x = -6;
      pctx.beginPath();
      pctx.arc(p.x, p.y, p.r * (1 + pBoost), 0, Math.PI * 2);
      pctx.fillStyle = "rgba(232,207,152," + Math.min(0.9, p.a + pBoost * 0.3) + ")";
      pctx.fill();
    }
    requestAnimationFrame(particleLoop);
  }

  function startParticles() {
    initParticles();
    resizeParticles();
    if (!pRunning && !reduceMotion && pctx) { pRunning = true; requestAnimationFrame(particleLoop); }
  }

  function stopParticles() {
    pRunning = false;
    if (pctx) pctx.clearRect(0, 0, pW, pH);
  }

  /* ---------------------------------------------------------
     FULLSCREEN
     --------------------------------------------------------- */
  function requestFS(el) {
    var fn = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
    if (!fn) return;
    try { var p = fn.call(el); if (p && p.catch) p.catch(function () {}); } catch (e) {}
  }

  function maybeAskFullscreen() {
    if (fullscreenAsked) return;
    fullscreenAsked = true;
    if (!document.fullscreenElement) requestFS(root);
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      var exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) { try { var p = exit.call(document); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
    } else requestFS(root);
  }

  /* ---------------------------------------------------------
     MODE SWITCHING
     --------------------------------------------------------- */
  function clearDeckStyles() {
    if (activeEntrance) { activeEntrance.kill(); activeEntrance = null; }
    clearIdle();
    if (!hasGSAP) {
      slides.forEach(function (s) { s.removeAttribute("style"); });
      return;
    }
    slides.forEach(function (s) {
      gsap.set(s, { clearProps: "all" });
      gsap.set($$("*", s), { clearProps: "opacity,visibility,transform,clipPath,filter" });
    });
    cleanParts();
  }

  function enterPresentation() {
    if (inPresentation) return;
    inPresentation = true;
    root.classList.add("presentation");
    try { localStorage.setItem("exhibition-mode", "presentation"); } catch (e) {}

    if (EX.disableScroll) EX.disableScroll();
    ensureSetup();
    addSlideClasses();   // re-applied after every scroll-mode round trip
    updateModeLabel();
    startParticles();

    index = 0;
    setActiveMeta();
    showOnly(slides[0]);
    afterReady(function () {
      if (!inPresentation) return;
      activateMedia(slides[0]);
      runEntrance(slides[0]);
      pBoost = 1;
    });
    if (EX.refresh) EX.refresh();
  }

  function enterScroll() {
    if (!inPresentation) return;
    if (activeTL) { activeTL.kill(); activeTL = null; }
    busy = false;
    inPresentation = false;
    root.classList.remove("presentation");
    try { localStorage.setItem("exhibition-mode", "scroll"); } catch (e) {}

    slides.forEach(function (s) { s.classList.remove("slide"); });
    clearDeckStyles();
    $$("video[data-src]").forEach(function (v) { v._visible = false; try { v.pause(); } catch (e) {} });

    stopParticles();
    updateModeLabel();
    if (EX.enableScroll) EX.enableScroll();
    window.scrollTo(0, 0);
    if (EX.refresh) EX.refresh();
  }

  /* ---------------------------------------------------------
     EVENTS
     --------------------------------------------------------- */
  function bindEvents() {
    if (bound) return;
    bound = true;

    $("#deck-prev") && $("#deck-prev").addEventListener("click", function () { nav(-1); });
    $("#deck-next") && $("#deck-next").addEventListener("click", function () { nav(1); });
    $("#deck-fullscreen") && $("#deck-fullscreen").addEventListener("click", toggleFullscreen);

    var modeBtn = $("#mode-toggle");
    modeBtn && modeBtn.addEventListener("click", function () {
      inPresentation ? enterScroll() : enterPresentation();
    });

    document.addEventListener("keydown", function (e) {
      if (!inPresentation) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var k = e.key;
      if (k === " " || k === "Spacebar" || k === "Space") {
        e.preventDefault();
        maybeAskFullscreen();
        nav(e.shiftKey ? -1 : 1);
      } else if (k === "ArrowRight" || k === "ArrowDown" || k === "PageDown") {
        e.preventDefault(); nav(1);
      } else if (k === "ArrowLeft" || k === "ArrowUp" || k === "PageUp") {
        e.preventDefault(); nav(-1);
      } else if (k === "Home") {
        e.preventDefault(); goTo(0, -1);
      } else if (k === "End") {
        e.preventDefault(); goTo(slides.length - 1, 1);
      } else if (k === "f" || k === "F") {
        e.preventDefault(); toggleFullscreen();
      }
    });

    /* touch: swipe horizontally, or tap the left/right edge (not on controls) */
    var tx = 0, ty = 0, tt = 0;
    document.addEventListener("touchstart", function (e) {
      if (e.touches.length !== 1) return;
      tx = e.touches[0].clientX; ty = e.touches[0].clientY; tt = Date.now();
    }, { passive: true });
    document.addEventListener("touchend", function (e) {
      if (!inPresentation || !e.changedTouches.length) return;
      var dx = e.changedTouches[0].clientX - tx;
      var dy = e.changedTouches[0].clientY - ty;
      var dt = Date.now() - tt;
      if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        nav(dx < 0 ? 1 : -1);
      } else if (Math.abs(dx) < 12 && Math.abs(dy) < 12 && dt < 400) {
        var t = e.target;
        if (t && t.closest && t.closest("button,a,audio,canvas,input,[data-audio-play],[data-video-toggle]")) return;
        var x = tx / window.innerWidth;
        if (x < 0.28) nav(-1);
        else if (x > 0.72) nav(1);
      }
    }, { passive: true });

    window.addEventListener("resize", resizeParticles);
  }

  /* ---------------------------------------------------------
     BOOT
     --------------------------------------------------------- */
  function boot() {
    ensureSetup();
    updateModeLabel();
    if (inPresentation) {
      if (EX.disableScroll) EX.disableScroll();
      addSlideClasses();
      startParticles();
      showOnly(slides[0]);
      afterReady(function () {
        if (!inPresentation) return;
        activateMedia(slides[0]);
        runEntrance(slides[0]);
        pBoost = 1;
      });
    }
    window.__deck = {
      next: function () { nav(1); },
      prev: function () { nav(-1); },
      go: function (n) { goTo(n, n >= index ? 1 : -1); },
      get index() { return index; },
      get count() { return slides.length; }
    };
  }

  boot();
})();
