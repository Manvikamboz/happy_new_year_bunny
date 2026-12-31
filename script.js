/* ==========================================================================
   Our Red Thread — Interactive Script
   Scroll-linked red thread drawing, sticker whispers, New Year modal & sparkles
   ========================================================================== */

(function () {
  "use strict";

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- 1. RED THREAD DRAW ANIMATION ----------
  const threadIds = ["threadHalo", "threadStrand", "threadCore", "threadHighlight"];
  const threadPaths = threadIds
    .map((id) => document.getElementById(id))
    .filter(Boolean);
  const pathMeta = threadPaths.map((path) => {
    const len = path.getTotalLength();
    path.style.strokeDasharray = `${len}`;
    path.style.strokeDashoffset = prefersReduced ? "0" : `${len}`;
    return { path, len };
  });

  const knotVedant = document.getElementById("knotVedant");
  const knotManvi = document.getElementById("knotManvi");
  const collageStage = document.getElementById("collageStage");
  const replayBtn = document.getElementById("replayThreadBtn");

  let isReplaying = false;
  let replayStart = 0;
  let lastProgress = prefersReduced ? 1 : 0;

  function applyThreadProgress(progress) {
    const p = Math.max(0, Math.min(1, progress));
    lastProgress = p;

    for (let i = 0; i < pathMeta.length; i++) {
      const { path, len } = pathMeta[i];
      // Stagger subtle outer layers slightly for organic hand-drawn feel
      const lag = i === 0 ? 0.025 : 0;
      const adjusted = Math.max(0, Math.min(1, (p - lag) / (1 - lag)));
      path.style.strokeDashoffset = `${len * (1 - adjusted)}`;
    }

    if (knotVedant) knotVedant.classList.toggle("is-visible", p > 0.015);
    if (knotManvi) knotManvi.classList.toggle("is-visible", p > 0.96);
  }

  function computeScrollProgress() {
    if (!collageStage) return 1;
    const rect = collageStage.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight;
    // Start drawing smoothly immediately on load (~22%), complete as bottom enters view
    const startPoint = vh * 0.72;
    const endPoint = rect.height * 0.86;
    const scrolled = startPoint - rect.top;
    const raw = scrolled / endPoint;
    return Math.max(0.24, Math.min(1, raw));
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function onScroll() {
    if (isReplaying || prefersReduced) return;
    applyThreadProgress(computeScrollProgress());
  }

  // Smooth opening intro draw when page loads
  if (!prefersReduced) {
    const targetInitial = computeScrollProgress();
    const introDuration = 1650;
    const introStart = performance.now();
    isReplaying = true;

    function introTick(now) {
      const t = Math.min(1, (now - introStart) / introDuration);
      applyThreadProgress(easeInOutCubic(t) * targetInitial);
      if (t < 1) {
        requestAnimationFrame(introTick);
      } else {
        isReplaying = false;
        onScroll();
      }
    }
    requestAnimationFrame(introTick);
  } else {
    applyThreadProgress(1);
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });

  if (replayBtn) {
    replayBtn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
      if (prefersReduced) {
        applyThreadProgress(1);
        return;
      }
      isReplaying = true;
      replayStart = performance.now();
      const duration = 2600;
      applyThreadProgress(0);

      function replayTick(now) {
        const t = Math.min(1, (now - replayStart) / duration);
        applyThreadProgress(easeInOutCubic(t));
        if (t < 1) {
          requestAnimationFrame(replayTick);
        } else {
          isReplaying = false;
        }
      }
      requestAnimationFrame(replayTick);
    });
  }

  // ---------- 2. SCROLL REVEAL FOR POEMS & KEEPSAKE ----------
  const revealEls = document.querySelectorAll("[data-reveal]");
  if ("IntersectionObserver" in window && !prefersReduced) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14 }
    );
    revealEls.forEach((el) => observer.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("is-revealed"));
  }

  // ---------- 3. STICKER WHISPERS & MINI SPARKLE BURSTS ----------
  const toast = document.getElementById("whisperToast");
  let toastTimer = null;

  function showWhisper(text) {
    if (!toast || !text) return;
    toast.textContent = text;
    toast.classList.add("is-shown");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove("is-shown");
    }, 3400);
  }

  const interactiveItems = document.querySelectorAll("[data-note]");
  interactiveItems.forEach((el) => {
    const trigger = (ev) => {
      // Envelope sticker opens the full letter modal directly
      if (el.id === "envelopeSticker") {
        openLetter();
        spawnBurst(ev.clientX || window.innerWidth / 2, ev.clientY || window.innerHeight / 2, 16);
        return;
      }

      const note = el.getAttribute("data-note");
      showWhisper(note);

      el.classList.remove("is-tapped");
      // Force reflow so animation replays cleanly
      void el.offsetWidth;
      el.classList.add("is-tapped");

      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      spawnBurst(cx, cy, 12);
    };

    el.addEventListener("click", trigger);
    if (el.getAttribute("role") === "button") {
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          trigger(e);
        }
      });
    }
  });

  // ---------- 4. NEW YEAR LOVE LETTER & "OPEN WHEN" MODAL ----------
  const letterModal = document.getElementById("letterModal");
  const openLetterBtn = document.getElementById("openLetterBtn");
  const letterClose = document.getElementById("letterClose");
  const letterBackdrop = document.getElementById("letterBackdrop");
  const letterDateEl = letterModal ? letterModal.querySelector(".letter-date") : null;
  const letterTitleEl = document.getElementById("letterTitle");
  const letterBodyEl = letterModal ? letterModal.querySelector(".letter-body") : null;

  const defaultLetter = {
    date: "New Year’s Eve · 2026",
    title: "My dearest Vedant,",
    paragraphs: [
      "When I look at our childhood pictures side by side, my heart goes really quiet. Two tiny people smiling in completely different rooms, completely different days — never guessing that years later, their laughter would end up sounding like home to each other.",
      "Thank you for every soft moment you gave me this year. For the calm in your voice, the warmth in the way you hold me, and the way even ordinary days feel like something worth remembering when I’m with you.",
      "Here’s to 2027 — to new memories, softer mornings, longer hugs, and holding tightly to this red thread that found its way to you from the very beginning.",
    ],
  };

  const openWhenLetters = {
    miss: {
      date: "Open when you miss me",
      title: "Close your eyes for a second,",
      paragraphs: [
        "If you’re missing me right now, I promise I’m carrying you right here in my mind too. Think about our favorite laugh, the warmth of your hand in mine, and how ridiculously easy it feels whenever we’re together again.",
        "Distance and busy hours are only pauses in the song — the red thread never stretches thin enough to break. I love you, and I can’t wait for the next hug.",
      ],
    },
    tired: {
      date: "Open when you’ve had a long day",
      title: "Breathe, my love,",
      paragraphs: [
        "You don’t have to carry the whole world on your shoulders tonight. Whatever today threw at you, you did enough — and I am so quietly, endlessly proud of how hard you try.",
        "Come rest your head here whenever you can. Tonight calls for warm food, zero pressure, and reminding you that you are deeply loved just as you are.",
      ],
    },
    loved: {
      date: "Open when you need a reminder",
      title: "In case you ever forget,",
      paragraphs: [
        "You are someone’s absolute favorite notification, someone’s calmest safe place, and the best thing that ever wandered into my life.",
        "Out of all the timelines and all the coincidences in the world, I would still pick you — loudly, softly, and every single time.",
      ],
    },
    morning: {
      date: "New Year’s Morning · 01 · 01 · 2027",
      title: "Happy first morning of 2027,",
      paragraphs: [
        "Good morning to my favorite person in this brand new year. I hope today feels slow, gentle, and warm — and I hope you wake up knowing how grateful I am that I get to step into 2027 holding your hand.",
        "May this year be soft with us, full of silly smiles, late-night talks, and memories we’ll keep forever.",
      ],
    },
  };

  function showLetterContent(content) {
    if (!letterModal || !content) return;
    if (letterDateEl) letterDateEl.textContent = content.date;
    if (letterTitleEl) letterTitleEl.textContent = content.title;
    if (letterBodyEl) {
      letterBodyEl.innerHTML = content.paragraphs
        .map((p) => `<p>${p}</p>`)
        .join("");
    }
    letterModal.hidden = false;
    document.body.style.overflow = "hidden";
    if (letterClose) letterClose.focus();
  }

  function openLetter() {
    showLetterContent(defaultLetter);
  }

  function closeLetter() {
    if (!letterModal) return;
    letterModal.hidden = true;
    document.body.style.overflow = "";
  }

  if (openLetterBtn) openLetterBtn.addEventListener("click", openLetter);
  if (letterClose) letterClose.addEventListener("click", closeLetter);
  if (letterBackdrop) letterBackdrop.addEventListener("click", closeLetter);
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && letterModal && !letterModal.hidden) {
      closeLetter();
    }
  });

  // Wire up "Open When..." envelope cards
  document.querySelectorAll("[data-ow]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-ow");
      if (openWhenLetters[key]) {
        const rect = btn.getBoundingClientRect();
        spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 14);
        showLetterContent(openWhenLetters[key]);
      }
    });
  });

  // ---------- 4B. "REASONS I LOVE YOU" NOTE DECK ----------
  const reasons = [
    "The way you calm my whole mind just by saying a few words in that steady voice of yours.",
    "How safe, soft, and genuinely understood I feel whenever I’m around you.",
    "The little smile you try to hide right before you say something sweet or funny.",
    "How you remember the tiniest details about me without even making a big deal out of it.",
    "The warmth of your hugs — the kind that instantly fixes a terrible day.",
    "How even doing absolutely nothing feels like my favorite plan when it’s with you.",
    "The kindness you show people when nobody else is watching.",
    "The way you look at me like I’m the only person in the room.",
    "Your laugh — honestly my favorite sound in the entire world.",
    "How proud I feel calling you mine, on both our easiest days and our busiest ones.",
    "The way you quietly make me believe we can figure out anything together.",
    "Because out of everyone in the world, my red thread found its way straight to you.",
  ];

  const reasonTextEl = document.getElementById("reasonText");
  const reasonCountEl = document.getElementById("reasonCount");
  const nextReasonBtn = document.getElementById("nextReasonBtn");
  let reasonIdx = 0;

  if (nextReasonBtn && reasonTextEl && reasonCountEl) {
    nextReasonBtn.addEventListener("click", () => {
      reasonIdx = (reasonIdx + 1) % reasons.length;
      reasonTextEl.classList.add("is-fading");
      setTimeout(() => {
        reasonTextEl.textContent = reasons[reasonIdx];
        reasonCountEl.textContent = `${String(reasonIdx + 1).padStart(2, "0")} / ${reasons.length}`;
        reasonTextEl.classList.remove("is-fading");
      }, 210);
      const rect = nextReasonBtn.getBoundingClientRect();
      spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 10);
    });
  }

  // ---------- 4C. REDEEMABLE 2027 LOVE COUPONS (persisted locally) ----------
  const couponStorageKey = "vedant_newyear_coupons_2027";
  let redeemed = {};
  try {
    redeemed = JSON.parse(localStorage.getItem(couponStorageKey) || "{}") || {};
  } catch {
    redeemed = {};
  }

  const couponEls = document.querySelectorAll("[data-coupon-id]");
  const resetCouponsBtn = document.getElementById("resetCouponsBtn");

  function saveCoupons() {
    try {
      localStorage.setItem(couponStorageKey, JSON.stringify(redeemed));
    } catch {
      /* ignore private browsing storage restrictions */
    }
  }

  couponEls.forEach((btn) => {
    const id = btn.getAttribute("data-coupon-id");
    if (redeemed[id]) btn.classList.add("is-redeemed");

    btn.addEventListener("click", () => {
      redeemed[id] = !redeemed[id];
      btn.classList.toggle("is-redeemed", redeemed[id]);
      saveCoupons();
      const rect = btn.getBoundingClientRect();
      if (redeemed[id]) {
        spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 14);
        showWhisper("Stamped! Send me a screenshot whenever you want to claim it ♥");
      } else {
        showWhisper("Saved back in your pocket for later.");
      }
    });
  });

  if (resetCouponsBtn) {
    resetCouponsBtn.addEventListener("click", () => {
      redeemed = {};
      saveCoupons();
      couponEls.forEach((btn) => btn.classList.remove("is-redeemed"));
      showWhisper("All coupons refreshed for 2027 ♥");
    });
  }

  // ---------- 4D. PLAYFUL "YES, ALWAYS" QUESTION ----------
  const yesForeverBtn = document.getElementById("yesForeverBtn");
  const noForeverBtn = document.getElementById("noForeverBtn");
  const questionReply = document.getElementById("questionReply");
  const teaseMessages = [
    "nice try, babe!",
    "that button is broken, try the red one",
    "nope, we’re already tied together!",
    "okay you’re just teasing me now",
  ];
  let teaseCount = 0;

  function dodgeNoButton() {
    if (!noForeverBtn) return;
    const dx = (Math.random() - 0.5) * 140;
    const dy = (Math.random() - 0.5) * 44;
    const scale = Math.max(0.76, 1 - teaseCount * 0.06);
    noForeverBtn.style.transform = `translate(${dx}px, ${dy}px) scale(${scale})`;
    if (questionReply) {
      questionReply.textContent = teaseMessages[teaseCount % teaseMessages.length];
    }
    teaseCount += 1;
  }

  if (noForeverBtn) {
    noForeverBtn.addEventListener("mouseenter", dodgeNoButton);
    noForeverBtn.addEventListener("click", (e) => {
      e.preventDefault();
      dodgeNoButton();
    });
  }

  if (yesForeverBtn) {
    yesForeverBtn.addEventListener("click", () => {
      if (noForeverBtn) noForeverBtn.style.display = "none";
      yesForeverBtn.textContent = "Locked in for 2027 ♥";
      if (questionReply) {
        questionReply.textContent = "Best answer ever. Happy New Year, my love — forever yours, Manvi ♥";
      }
      fireCelebration();
    });
  }

  // ---------- 5. AMBIENT FLOATING HEARTS / SPARKLES CANVAS ----------
  const canvas = document.getElementById("ambientCanvas");
  const ctx = canvas ? canvas.getContext("2d") : null;
  let particles = [];
  let cw = 0;
  let ch = 0;

  function resizeCanvas() {
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cw = window.innerWidth;
    ch = window.innerHeight;
    canvas.width = cw * dpr;
    canvas.height = ch * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  const palette = ["#a82c2f", "#cf6e6b", "#dfb5a8", "#c9a461", "#7c2330"];

  function drawMiniHeart(x, y, size, angle, color, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(size, size);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -0.35);
    ctx.bezierCurveTo(0.5, -1.0, 1.2, -0.2, 0, 0.85);
    ctx.bezierCurveTo(-1.2, -0.2, -0.5, -1.0, 0, -0.35);
    ctx.fill();
    ctx.restore();
  }

  function spawnBurst(x, y, count) {
    if (prefersReduced || !ctx) return;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const spd = 1.6 + Math.random() * 3.4;
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.4,
        size: 4 + Math.random() * 5,
        rot: (Math.random() - 0.5) * 0.8,
        vrot: (Math.random() - 0.5) * 0.08,
        life: 0,
        maxLife: 48 + Math.random() * 34,
        color: palette[Math.floor(Math.random() * palette.length)],
        isHeart: Math.random() < 0.72,
      });
    }
  }

  function renderParticles() {
    if (!ctx) return;
    ctx.clearRect(0, 0, cw, ch);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += 1;
      if (p.life >= p.maxLife) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += 0.055;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vrot;
      const alpha = 1 - p.life / p.maxLife;
      if (p.isHeart) {
        drawMiniHeart(p.x, p.y, p.size, p.rot, p.color, alpha * 0.9);
      } else {
        ctx.save();
        ctx.globalAlpha = alpha * 0.85;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    requestAnimationFrame(renderParticles);
  }
  requestAnimationFrame(renderParticles);

  // ---------- 6. LIVE NEW YEAR 2027 COUNTDOWN ----------
  const cdHours = document.getElementById("cdHours");
  const cdMins = document.getElementById("cdMins");
  const cdSecs = document.getElementById("cdSecs");
  const nyeLabel = document.getElementById("nyeLabel");
  const nyeTimer = document.getElementById("nyeTimer");
  const celebrateBtn = document.getElementById("celebrateBtn");

  const targetMidnight = new Date("2027-01-01T00:00:00").getTime();
  let midnightCelebrated = false;

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function updateCountdown() {
    const now = Date.now();
    const diff = targetMidnight - now;

    if (diff <= 0) {
      if (nyeLabel) nyeLabel.textContent = "happy new year 2027, vedant";
      if (nyeTimer) {
        nyeTimer.innerHTML =
          '<span style="font-family: Allura, cursive; font-size: 2.35rem; color: #9e262b;">Here’s to us, forever ♥</span>';
      }
      if (!midnightCelebrated) {
        midnightCelebrated = true;
        fireCelebration();
      }
      return;
    }

    const totalSec = Math.floor(diff / 1000);
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;

    if (cdHours) cdHours.textContent = pad(hrs);
    if (cdMins) cdMins.textContent = pad(mins);
    if (cdSecs) cdSecs.textContent = pad(secs);
  }

  function fireCelebration() {
    const points = [
      [cw * 0.25, ch * 0.42],
      [cw * 0.5, ch * 0.34],
      [cw * 0.75, ch * 0.42],
    ];
    points.forEach(([px, py], idx) => {
      setTimeout(() => spawnBurst(px, py, 26), idx * 180);
    });
  }

  if (celebrateBtn) {
    celebrateBtn.addEventListener("click", () => {
      fireCelebration();
      showWhisper("May every wish we whisper for 2027 lead us even closer. ♥");
    });
  }

  updateCountdown();
  setInterval(updateCountdown, 1000);
})();
