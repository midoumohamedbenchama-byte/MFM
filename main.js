/* ============================================================
   MUSIC / HUMAN ENGINEERING — motion & interaction controller
   - GSAP / ScrollTrigger / Flip / CustomEase
   - exact PowerPoint trim windows, lazy media, reactive audio
   - degrades gracefully if the CDN is unavailable
   ============================================================ */

(function () {
  "use strict";

  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var hasGSAP = !!(window.gsap && window.ScrollTrigger);
  var hasFlip = !!(window.gsap && window.Flip);
  var preloader = $("#preloader");
  var introTimeline = null;

  if (hasGSAP) {
    gsap.registerPlugin(ScrollTrigger);
    if (window.Flip) gsap.registerPlugin(Flip);
    if (window.CustomEase) {
      gsap.registerPlugin(CustomEase);
      CustomEase.create("luxe", "M0,0 C0.16,1 0.3,1 1,1");
      gsap.defaults({ ease: "luxe" });
    }
  }

  /* ---------------------------------------------------------
     1. TEXT MATCH-CUT PRELOADER
     --------------------------------------------------------- */
  function finishIntro() {
    if (preloader) {
      if (hasGSAP && !reduceMotion) {
        gsap.to(preloader, {
          scale: 2.4, opacity: 0, duration: 0.85, ease: "power3.inOut",
          onComplete: function () { preloader.style.display = "none"; }
        });
      } else {
        preloader.style.display = "none";
      }
    }
    document.documentElement.classList.remove("is-loading");
    window.dispatchEvent(new Event("exhibition:ready"));
    if (hasGSAP) ScrollTrigger.refresh();
  }

  function runIntro() {
    if (!preloader) return;
    document.documentElement.classList.add("is-loading");

    if (!hasGSAP || reduceMotion) {
      finishIntro();
      return;
    }

    var streams = $$(".stream", preloader);
    var focus = $("#focus-word", preloader);
    var pillars = $(".pillars", preloader);
    var words = ["MUSIC", "INDUSTRY", "TAYLORISM", "CULTURE"];

    gsap.set(streams, { yPercent: -110, filter: "blur(8px)" });
    gsap.set(focus, { scale: 0.86, opacity: 0, filter: "blur(14px)" });
    gsap.set(pillars, { opacity: 0, y: 22, letterSpacing: "0.5em" });

    introTimeline = gsap.timeline({ onComplete: finishIntro });

    // rapid archival text flicker
    for (var cycle = 0; cycle < 4; cycle++) {
      introTimeline.fromTo(streams,
        { yPercent: -110, filter: "blur(8px)" },
        { yPercent: 110, filter: "blur(1.2px)", duration: 0.42, stagger: 0.045, ease: "none" },
        cycle * 0.34
      );
    }

    // focal keyword match-cuts, then settles
    words.forEach(function (word, i) {
      var at = 0.42 + i * 0.34;
      introTimeline.call(function () { focus.textContent = word; }, null, at);
      introTimeline.fromTo(focus,
        { opacity: 0.25, scale: 1.18, filter: "blur(6px)" },
        { opacity: 1, scale: 1, filter: "blur(0px)", duration: 0.3, ease: "power4.out" },
        at
      );
    });

    introTimeline.to(focus, { textShadow: "0 0 26px rgba(232,207,152,0.95), 0 0 80px rgba(180,119,53,0.6)", duration: 0.4 }, 1.55);
    introTimeline.to(pillars, { opacity: 1, y: 0, letterSpacing: "0.28em", duration: 0.65, stagger: 0.09 }, 1.72);
    introTimeline.to(streams, { opacity: 0, duration: 0.45, stagger: 0.02 }, 2.0);
    introTimeline.to({}, { duration: 0.28 });
  }

  var skip = $("#skip-intro");
  if (skip) {
    skip.addEventListener("click", function () {
      if (introTimeline) introTimeline.kill();
      finishIntro();
    });
  }

  /* ---------------------------------------------------------
     2. SCROLL-DRIVEN EDITORIAL MOTION
     --------------------------------------------------------- */
  var scrollCtx = null;

  function enableScrollMotion() {
    if (!hasGSAP || reduceMotion) return;
    if (scrollCtx) { scrollCtx.revert(); scrollCtx = null; }

    scrollCtx = gsap.context(function () {

    // progress rail
    gsap.to("#progress-fill", {
      width: "100%", ease: "none",
      scrollTrigger: { trigger: document.body, start: "top top", end: "bottom bottom", scrub: 0.25 }
    });

    // opening : layered parallax over the ambient film
    $$(".panel").forEach(function (panel) {
      var depth = parseFloat(panel.getAttribute("data-depth")) || 0.1;
      gsap.to(panel, {
        y: function () { return -window.innerHeight * depth * 0.85; },
        opacity: 0.15,
        ease: "none",
        scrollTrigger: { trigger: "#opening", start: "top top", end: "bottom bottom", scrub: 1 }
      });
    });
    gsap.to(".ambient-light", {
      xPercent: -45, yPercent: 60, ease: "none",
      scrollTrigger: { trigger: "#opening", start: "top top", end: "bottom bottom", scrub: 1.2 }
    });

    // record : archival plates drift at different speeds
    $$(".archive-figure").forEach(function (fig, i) {
      gsap.fromTo(fig, { y: i % 2 === 0 ? 90 : 170 }, {
        y: i % 2 === 0 ? -130 : -40, ease: "none",
        scrollTrigger: { trigger: "#record", start: "top bottom", end: "bottom top", scrub: 1 }
      });
    });
    gsap.from(".year-ghost", {
      xPercent: 25, opacity: 0, ease: "none",
      scrollTrigger: { trigger: "#record", start: "top bottom", end: "bottom top", scrub: 1 }
    });

    // signal : copy reveal + endless ticker
    gsap.from(".signal-copy > *", {
      y: 60, opacity: 0, duration: 1.1, stagger: 0.12,
      scrollTrigger: { trigger: "#signal", start: "top 68%", once: true }
    });
    gsap.to(".signal-copy", {
      yPercent: -9, opacity: 0.35, ease: "none",
      scrollTrigger: { trigger: "#signal", start: "top top", end: "bottom top", scrub: 1 }
    });
    gsap.to(".signal-ticker span", { xPercent: -100, duration: 24, repeat: -1, ease: "none" });

    // audio decks : staggered entrance
    $$(".deck").forEach(function (deck) {
      gsap.from(deck, {
        y: 90, opacity: 0, duration: 1.2,
        scrollTrigger: { trigger: deck, start: "top 82%", once: true }
      });
    });

    // films : editorial copy reveals
    $$(".film__copy > *, .culture-copy > *").forEach(function (el) {
      gsap.from(el, {
        y: 45, opacity: 0, duration: 1,
        scrollTrigger: { trigger: el, start: "top 88%", once: true }
      });
    });
    gsap.to(".culture-copy--top", {
      yPercent: -22, opacity: 0.25, ease: "none",
      scrollTrigger: { trigger: "#culture", start: "top top", end: "bottom top", scrub: 1 }
    });
    gsap.to(".culture-copy--bottom", {
      yPercent: -10, ease: "none",
      scrollTrigger: { trigger: "#culture", start: "top bottom", end: "bottom top", scrub: 1 }
    });

    // taylorism chapter reveals
    gsap.from(".system-head > *", {
      y: 60, opacity: 0, duration: 1, stagger: 0.1,
      scrollTrigger: { trigger: ".system-head", start: "top 78%", once: true }
    });
    gsap.from(".case", {
      y: 70, opacity: 0, duration: 1, stagger: 0.14,
      scrollTrigger: { trigger: ".system-cases", start: "top 82%", once: true }
    });
    gsap.from(".system-coda", {
      opacity: 0, scale: 0.94, duration: 1.2,
      scrollTrigger: { trigger: ".system-coda", start: "top 88%", once: true }
    });

    // conclusion collage : depth parallax
    $$(".collage__item").forEach(function (item, i) {
      gsap.to(item, {
        yPercent: (i % 3 === 0 ? -14 : i % 3 === 1 ? 9 : -6),
        ease: "none",
        scrollTrigger: { trigger: "#conclusion", start: "top bottom", end: "bottom top", scrub: 1.1 }
      });
    });
    gsap.from(".conclusion-copy > *", {
      y: 50, opacity: 0, duration: 1, stagger: 0.1,
      scrollTrigger: { trigger: ".conclusion-copy", start: "top 78%", once: true }
    });

    // gentle snapping inside the conclusion narrative
    ScrollTrigger.create({
      trigger: "#conclusion",
      start: "top top",
      end: "bottom bottom",
      snap: { snapTo: [0, 0.5, 1], duration: { min: 0.2, max: 0.6 }, delay: 0.12, ease: "power2.inOut" }
    });

    // outro : staggered editorial credits
    ["#outro .outro-head > *", ".sources-col", ".credit-card", ".outro-sign > *"].forEach(function (sel) {
      gsap.from(sel, {
        y: 40, opacity: 0, duration: 1, stagger: 0.12,
        scrollTrigger: { trigger: sel === "#outro .outro-head > *" ? "#outro" : sel, start: "top 85%", once: true }
      });
    });

    // active chapter indicator
    var targets = { opening: "opening", record: "record", signal: "signal", screen: "screen", taylorism: "taylorism", culture: "culture", outro: "outro" };
    Object.keys(targets).forEach(function (id) {
      var section = document.getElementById(id);
      if (!section) return;
      ScrollTrigger.create({
        trigger: section,
        start: "top 50%",
        end: "bottom 50%",
        onToggle: function (self) {
          if (!self.isActive) return;
          $$(".chapter-nav button").forEach(function (btn) {
            btn.classList.toggle("is-active", btn.getAttribute("data-target") === id);
          });
        }
      });
    });

    initInterstitials();
    initFlashes();
    });

    ScrollTrigger.refresh();
  }

  function disableScrollMotion() {
    if (scrollCtx) { scrollCtx.revert(); scrollCtx = null; }
  }

  /* ---------------------------------------------------------
     3. CHRONOGRAPH / CULTURE INTERSTITIALS (pinned, scrubbed)
     --------------------------------------------------------- */
  function initInterstitials() {
    ["#interstitial-taylorism", "#interstitial-culture"].forEach(function (selector) {
      var section = $(selector);
      if (!section) return;
      var letters = $$(".kinetic-word span", section);
      var grid = $(".interstitial__grid", section);
      var sweep = $(".interstitial__sweep", section);
      var halo = $(".culture-halo", section);
      var label = $("[data-int-label]", section);
      var foot = $(".interstitial__foot", section);

      var tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: "+=120%",
          scrub: 1,
          pin: true,
          anticipatePin: 1
        }
      });

      if (grid || halo) {
        tl.fromTo(grid || halo, { opacity: 0, scale: 0.72 }, { opacity: 1, scale: 1, duration: 0.55 }, 0);
      }
      if (label) tl.fromTo(label, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.3 }, 0.05);
      tl.fromTo(letters,
        { opacity: 0, yPercent: 65, rotateX: -78 },
        { opacity: 1, yPercent: 0, rotateX: 0, duration: 0.5, stagger: 0.055, ease: "power3.out" },
        0.12
      );
      if (sweep) tl.fromTo(sweep, { x: "-45vw" }, { x: "125vw", duration: 0.95, ease: "none" }, 0.18);
      if (foot) tl.fromTo($$("span", foot), { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.3, stagger: 0.08 }, 0.72);
      tl.to(letters, { filter: "drop-shadow(0 0 34px rgba(232,207,152,0.85))", duration: 0.3 }, 0.7);
    });
  }

  /* ---------------------------------------------------------
     4. OPTICAL FLASH TRANSITIONS
     --------------------------------------------------------- */
  function flash() {
    if (!hasGSAP || reduceMotion) return;
    gsap.killTweensOf("#flash");
    gsap.timeline()
      .fromTo("#flash", { opacity: 0 }, { opacity: 0.92, duration: 0.09, ease: "power4.out" })
      .to("#flash", { opacity: 0, duration: 1.05, ease: "power4.out" });
  }

  function initFlashes() {
    ["#audio", "#screen", "#culture"].forEach(function (id) {
      var section = $(id);
      if (!section) return;
      ScrollTrigger.create({ trigger: section, start: "top 62%", onEnter: flash, onEnterBack: flash });
    });
    $$(".deck")[1] && ScrollTrigger.create({ trigger: $$(".deck")[1], start: "top 70%", onEnter: flash, onEnterBack: flash });
  }

  /* ---------------------------------------------------------
     5. CONTROLLED VIDEO — exact PowerPoint trim boundaries
     st/end are amounts removed from the START and END of the
     source, in milliseconds (MS-PPTX CT_MediaTrim).
     --------------------------------------------------------- */
  function initVideos() {
    var videos = $$("video[data-src]");

    videos.forEach(function (video) {
      var trimStart = parseFloat(video.getAttribute("data-trim-start")) || 0;
      var trimEnd = parseFloat(video.getAttribute("data-trim-end")) || 0;
      var start = trimStart / 1000;
      var end = Infinity;
      var visible = false;
      var seekGuard = false;
      var host = video.closest("section");
      var label = video.parentElement.querySelector("[data-trim-label]") || (host ? host.querySelector("[data-trim-label]") : null);

      function bounded() { return trimEnd > 0 && isFinite(end); }

      function seekToStart() {
        if (!bounded()) return;
        try { video.currentTime = start; } catch (e) { /* not seekable yet */ }
      }

      video.addEventListener("loadedmetadata", function () {
        end = trimEnd > 0 ? Math.max(start + 0.1, video.duration - trimEnd / 1000) : video.duration;
        if (label && bounded()) {
          label.textContent = start.toFixed(3) + "s → " + end.toFixed(3) + "s";
        }
        seekToStart();
      });

      // Some browsers ignore a seek in loadedmetadata; assert it again once
      // frame data is available and before playback begins.
      video.addEventListener("loadeddata", seekToStart);

      video.addEventListener("seeking", function () { seekGuard = true; });
      video.addEventListener("seeked", function () { seekGuard = false; });

      video.addEventListener("timeupdate", function () {
        if (!bounded() || seekGuard) return;
        if (video.currentTime < start - 0.12 || video.currentTime >= end - 0.05 || video.currentTime >= video.duration - 0.05) {
          seekToStart();
          if (!video.dataset.userPaused) { var p = video.play(); if (p && p.catch) p.catch(function () {}); }
        }
      });

      video.addEventListener("ended", function () {
        if (!bounded()) return;
        try { video.currentTime = start; } catch (e) { /* ignore */ }
        if (!video.dataset.userPaused) { var p = video.play(); if (p && p.catch) p.catch(function () {}); }
      });

      video._tryPlay = function () {
        if (video.dataset.userPaused || reduceMotion) return;
        var p = video.play();
        if (p && p.catch) p.catch(function () { /* autoplay blocked — poster remains */ });
      };

      video.addEventListener("canplay", function () {
        if (bounded() && (video.currentTime < start - 0.12 || video.currentTime > end + 0.12)) seekToStart();
        if (visible) video._tryPlay();
      });
    });

    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          var video = entry.target;
          // In presentation mode the deck controller owns video activation:
          // every slide is geometrically on-screen, so viewport observation
          // would otherwise load and play every film at once.
          if (document.documentElement.classList.contains("presentation")) return;
          if (entry.isIntersecting) {
            if (!video.getAttribute("src") && video.dataset.src) {
              video.setAttribute("src", video.dataset.src);
              video.load();
            }
            video._visible = true;
            video._tryPlay();
          } else {
            video._visible = false;
            video.pause();
          }
        });
      }, { rootMargin: "40% 0px", threshold: 0.01 });
      videos.forEach(function (v) { io.observe(v); });
    } else {
      videos.forEach(function (v) { v.src = v.dataset.src; v.load(); });
    }

    // play / pause controls
    $$("[data-video-toggle]").forEach(function (btn) {
      var media = btn.closest(".film__media");
      var section = btn.closest("section");
      var video = media ? media.querySelector("video") : (section ? section.querySelector("video.trim-video") : null);
      if (!video) return;
      btn.addEventListener("click", function () {
        if (video.paused) {
          video.dataset.userPaused = "";
          var p = video.play();
          if (p && p.catch) p.catch(function () {});
          btn.textContent = "❚❚";
          btn.setAttribute("aria-label", "Pause video");
        } else {
          video.dataset.userPaused = "1";
          video.pause();
          btn.textContent = "▶";
          btn.setAttribute("aria-label", "Play video");
        }
      });
    });
  }

  /* ---------------------------------------------------------
     6. INTERACTIVE AUDIO — vinyl widgets + reactive waveform
     --------------------------------------------------------- */
  function fmtTime(s) {
    if (!isFinite(s)) return "0:00";
    var m = Math.floor(s / 60);
    var sec = Math.floor(s % 60);
    return m + ":" + (sec < 10 ? "0" : "") + sec;
  }

  function initAudio() {
    var decks = $$("[data-deck]");

    decks.forEach(function (deck) {
      var audio = $("[data-audio]", deck);
      var btn = $("[data-audio-play]", deck);
      var icon = $(".play-icon", btn);
      var canvas = $("[data-waveform]", deck);
      var current = $("[data-audio-current]", deck);
      var duration = $("[data-audio-duration]", deck);
      var vinyl = $("[data-vinyl]", deck);
      var bars = $$(".deck__bars i", deck);
      var ctx2d = canvas ? canvas.getContext("2d") : null;
      var graph = null;
      var raf = null;
      var spin = null;

      if (!audio || !btn) return;

      audio.addEventListener("loadedmetadata", function () { duration.textContent = fmtTime(audio.duration); });
      audio.addEventListener("timeupdate", function () { current.textContent = fmtTime(audio.currentTime); });
      audio.addEventListener("ended", function () { resetUI(); });

      function resetUI() {
        icon.textContent = "▶";
        btn.setAttribute("aria-label", "Play " + (deck.dataset.deck === "a" ? "Side A" : "Side B"));
        if (raf) { cancelAnimationFrame(raf); raf = null; }
        if (spin && hasGSAP) spin.pause();
        drawIdle();
      }

      function ensureGraph() {
        if (graph || !(window.AudioContext || window.webkitAudioContext)) return;
        try {
          var AC = window.AudioContext || window.webkitAudioContext;
          var audioCtx = new AC();
          var source = audioCtx.createMediaElementSource(audio);
          var analyser = audioCtx.createAnalyser();
          analyser.fftSize = 128;
          analyser.smoothingTimeConstant = 0.82;
          source.connect(analyser);
          analyser.connect(audioCtx.destination);
          graph = { ctx: audioCtx, analyser: analyser, data: new Uint8Array(analyser.frequencyBinCount) };
        } catch (e) { graph = null; }
      }

      function drawBars(values) {
        if (!ctx2d) return;
        var w = canvas.width, h = canvas.height;
        ctx2d.clearRect(0, 0, w, h);
        var count = values.length;
        var bw = w / count;
        for (var i = 0; i < count; i++) {
          var v = values[i];
          var bh = Math.max(2, v * h);
          var grad = ctx2d.createLinearGradient(0, h, 0, h - bh);
          grad.addColorStop(0, "rgba(180,119,53,0.35)");
          grad.addColorStop(1, "rgba(232,207,152,0.95)");
          ctx2d.fillStyle = grad;
          ctx2d.fillRect(i * bw + bw * 0.22, h - bh, bw * 0.56, bh);
        }
      }

      function drawIdle() {
        if (!ctx2d) return;
        var idle = [];
        for (var i = 0; i < 64; i++) {
          idle.push(0.05 + 0.035 * Math.abs(Math.sin(i * 0.36)));
        }
        drawBars(idle);
      }

      function drawReactive() {
        if (!graph) { drawIdle(); return; }
        raf = requestAnimationFrame(drawReactive);
        graph.analyser.getByteFrequencyData(graph.data);
        var out = [];
        var step = graph.data.length / 64;
        for (var i = 0; i < 64; i++) out.push(graph.data[Math.floor(i * step)] / 255);
        drawBars(out);
        bars.forEach(function (bar, i) {
          bar.style.height = Math.max(12, out[i * 5] * 100) + "%";
          bar.style.opacity = 0.35 + out[i * 5] * 0.65;
        });
      }

      btn.addEventListener("click", function () {
        if (!audio.paused) {
          audio.pause();
          resetUI();
          return;
        }
        decks.forEach(function (other) {
          var a = $("[data-audio]", other);
          if (a && a !== audio) { a.pause(); var b = $("[data-audio-play]", other); if (b) $(".play-icon", b).textContent = "▶"; }
        });
        ensureGraph();
        if (graph && graph.ctx.state === "suspended") graph.ctx.resume();
        var promise = audio.play();
        if (promise && promise.catch) promise.catch(function () {});
        icon.textContent = "❚❚";
        btn.setAttribute("aria-label", "Pause " + (deck.dataset.deck === "a" ? "Side A" : "Side B"));
        if (hasGSAP && !reduceMotion && vinyl) {
          if (!spin) spin = gsap.to(vinyl, { rotation: 360, duration: 5, repeat: -1, ease: "none", paused: true });
          spin.play();
        }
        if (!raf) drawReactive();
      });

      audio.addEventListener("pause", function () {
        if (!audio.ended) resetUI();
      });

      drawIdle();
    });
  }

  /* ---------------------------------------------------------
     7. POINTER PARALLAX / 3D TILT
     --------------------------------------------------------- */
  function initTilt() {
    if (!hasGSAP || reduceMotion || !window.matchMedia("(pointer: fine)").matches) return;
    $$("[data-tilt]").forEach(function (el) {
      var rx = gsap.quickTo(el, "rotationX", { duration: 0.6, ease: "power3.out" });
      var ry = gsap.quickTo(el, "rotationY", { duration: 0.6, ease: "power3.out" });
      var moveX = gsap.quickTo(el, "x", { duration: 0.6, ease: "power3.out" });
      var moveY = gsap.quickTo(el, "y", { duration: 0.6, ease: "power3.out" });
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width - 0.5;
        var py = (e.clientY - r.top) / r.height - 0.5;
        rx(-py * 11); ry(px * 13); moveX(px * 8); moveY(py * 8);
      });
      el.addEventListener("pointerleave", function () { rx(0); ry(0); moveX(0); moveY(0); });
    });
  }

  /* ---------------------------------------------------------
     8. FLIP — collage / index layout switch
     --------------------------------------------------------- */
  function initFlipToggle() {
    var collage = $("#collage");
    var toggle = $("#layout-toggle");
    if (!collage || !toggle) return;
    toggle.addEventListener("click", function () {
      var turningOn = !collage.classList.contains("is-index");
      if (!hasFlip || reduceMotion) {
        collage.classList.toggle("is-index", turningOn);
      } else {
        var state = Flip.getState($$("[data-collage]", collage));
        collage.classList.toggle("is-index", turningOn);
        Flip.from(state, { duration: 0.95, ease: "power3.inOut", absolute: true, scale: true, stagger: 0.035 });
      }
      toggle.setAttribute("aria-pressed", String(turningOn));
      toggle.innerHTML = turningOn ? "VIEW COLLAGE <span>⇄</span>" : "VIEW INDEX <span>⇄</span>";
      if (hasGSAP) ScrollTrigger.refresh();
    });
  }

  /* ---------------------------------------------------------
     9. NAVIGATION
     --------------------------------------------------------- */
  function initNav() {
    $$(".chapter-nav button").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var target = document.getElementById(btn.getAttribute("data-target"));
        if (target) target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      });
    });
    window.addEventListener("pagehide", function () {
      if (hasGSAP) ScrollTrigger.getAll().forEach(function (t) { t.kill(); });
    });
  }

  /* ---------------------------------------------------------
     BOOT
     --------------------------------------------------------- */
  window.__exhibition = {
    hasGSAP: hasGSAP,
    reduceMotion: reduceMotion,
    enableScroll: enableScrollMotion,
    disableScroll: disableScrollMotion,
    refresh: function () { if (hasGSAP) ScrollTrigger.refresh(); }
  };

  if (!document.documentElement.classList.contains("presentation")) enableScrollMotion();
  initVideos();
  initAudio();
  initTilt();
  initFlipToggle();
  initNav();
  runIntro();

  window.addEventListener("load", function () { if (hasGSAP) ScrollTrigger.refresh(); });
})();
