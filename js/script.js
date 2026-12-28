/* =========================================================
   APC 2027 — Site scripts 
   ========================================================= */

/* ---------- 1. Countdown timer ---------- */
const REGISTRATION_OPENS = new Date((typeof APC_CONFIG !== "undefined" && APC_CONFIG.REGISTRATION_OPENS) || "2027-01-02T00:00:00+08:00");
const OPENS_TEXT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kuala_Lumpur" }).format(REGISTRATION_OPENS);
document.querySelectorAll(".js-opens-date").forEach(function (el) { el.textContent = OPENS_TEXT; });

.
const CONFERENCE_START = new Date("2027-04-14T00:00:00+08:00");

function updateCountdown() {
  const daysEl = document.getElementById("cd-days");
  const hoursEl = document.getElementById("cd-hours");
  const minsEl = document.getElementById("cd-mins");
  const secsEl = document.getElementById("cd-secs");
  const captionEl = document.getElementById("cd-caption");

  // Inner pages have no countdown widget, so quietly skip them.
  if (!daysEl || !hoursEl || !minsEl || !secsEl) return;

  const now = new Date();
  const registrationOpen = now >= REGISTRATION_OPENS;
  const target = registrationOpen ? CONFERENCE_START : REGISTRATION_OPENS;
  const diff = Math.max(target - now, 0);

  daysEl.textContent = Math.floor(diff / (1000 * 60 * 60 * 24));
  hoursEl.textContent = Math.floor((diff / (1000 * 60 * 60)) % 24);
  minsEl.textContent = Math.floor((diff / (1000 * 60)) % 60);
  secsEl.textContent = Math.floor((diff / 1000) % 60);

  if (captionEl) {
    if (!registrationOpen) captionEl.textContent = "until registration opens";
    else if (diff > 0) captionEl.textContent = "until we meet in Kuala Lumpur";
    else captionEl.textContent = "APC 2027 is here!";
  }

  // Once registration is open, swap "Notify Me" wording for "Register Now".
  if (registrationOpen) {
    document.querySelectorAll("[data-cta]").forEach((el) => {
      el.textContent = "Register Now";
    });
    const finalText = document.getElementById("finalCtaText");
    if (finalText) finalText.textContent = "Registration is open. Secure your seat in Kuala Lumpur.";
  }
}

updateCountdown();
setInterval(updateCountdown, 1000);

/* ---------- 2. Delegate counter ---------- */
const DELEGATE_COUNT = 0;
const COUNTRY_COUNT = 0;

const counterBanner = document.getElementById("delegateCounter");
const liveStats = document.getElementById("liveStats");

// Show the whole panel if either half has something to show
function syncLive() {
  if (!liveStats) return;
  const countersShown = counterBanner && !counterBanner.hidden;
  const chartShown = document.getElementById("countryChart") && !document.getElementById("countryChart").hidden;
  liveStats.hidden = !(countersShown || chartShown);
}

function showCounter(delegates, countries) {
  if (!counterBanner || !(delegates > 0)) return;
  document.getElementById("delegateCount").textContent = delegates;
  document.getElementById("countryCount").textContent = countries;
  counterBanner.hidden = false;
  syncLive();
}

// Manual numbers (used only if the live numbers below can't be loaded)
showCounter(DELEGATE_COUNT, COUNTRY_COUNT);

// Live numbers straight from the registration Sheet
const countryChart = document.getElementById("countryChart");
const countryList = document.getElementById("countryList");
const countryMore = document.getElementById("countryMore");
const CHART_STYLE = "horizontal";
const CHART_ROWS = 8;
let chartExpanded = false;
let chartData = [];

function renderCountryChart() {
  if (!countryChart || !chartData.length) return;
  const vertical = CHART_STYLE === "vertical";
  const max = chartData[0].count;
  const rows = chartExpanded ? chartData : chartData.slice(0, CHART_ROWS);
  countryList.innerHTML = "";
  countryList.className = "country-chart__list" + (vertical ? " country-chart__list--vertical" : "");
  rows.forEach(function (row) {
    const li = document.createElement("li");
    li.className = "country-chart__row";
    li.setAttribute("aria-label", row.country + ": " + row.count);
    const name = document.createElement("span");
    name.className = "country-chart__name";
    name.textContent = row.country;
    name.title = row.country;
    const bar = document.createElement("span");
    bar.className = "country-chart__bar";
    const pct = Math.max(4, Math.round((row.count / max) * 100)) + "%";
    if (vertical) {
      const plot = document.createElement("span");
      plot.className = "country-chart__plot";
      bar.style.height = pct;
      bar.setAttribute("data-count", row.count);
      plot.appendChild(bar);
      li.appendChild(plot);
      li.appendChild(name);
    } else {
      bar.style.width = pct;
      const track = document.createElement("span");
      track.className = "country-chart__track";
      track.appendChild(bar);
      const num = document.createElement("span");
      num.className = "country-chart__count";
      num.textContent = row.count;
      li.appendChild(name); li.appendChild(track); li.appendChild(num);
    }
    countryList.appendChild(li);
  });
  countryMore.hidden = chartData.length <= CHART_ROWS;
  countryMore.textContent = chartExpanded ? "Show fewer" : "Show all " + chartData.length;
  countryChart.hidden = false;
  syncLive();
}

if (countryMore) {
  countryMore.addEventListener("click", function () { chartExpanded = !chartExpanded; renderCountryChart(); });
}

function loadLiveStats() {
  fetch(APC_CONFIG.SCRIPT_URL + "?action=stats")
    .then(function (r) { return r.json(); })
    .then(function (s) {
      if (!s || !s.ok) return;
      showCounter(s.delegates, s.countries);
      if (Array.isArray(s.byCountry)) {
        chartData = s.byCountry;
        renderCountryChart();
        const stamp = document.getElementById("countryUpdated");
        if (stamp) stamp.textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      }
    })
    .catch(function () { /* stay quiet: the counter and chart just don't show */ });
}

if ((counterBanner || countryChart) && typeof APC_CONFIG !== "undefined" && APC_CONFIG.SCRIPT_URL) {
  loadLiveStats();
  // Refresh every 5 minutes while the page is open and visible
  setInterval(function () { if (!document.hidden) loadLiveStats(); }, 300000);
}

/* ---------- 3. Mobile menu ---------- */
const navToggle = document.getElementById("navToggle");
const navLinks = document.getElementById("navLinks");

if (navToggle && navLinks) {
  navToggle.addEventListener("click", () => {
    navLinks.classList.toggle("navbar__links--open");
  });
}

/* ---------- 4. Tepi chatbot (rule-based FAQ) ---------- */
const FAQ = [
  {
    label: "Registration",
    answer: "Registration opens on " + OPENS_TEXT + ". You'll find the registration form on the Delegates page."
  },
  {
    label: "Dates & venue",
    answer: "APC 2027 takes place in Kuala Lumpur, Malaysia, from 14 to 18 April 2027. The venue will be announced on the Venue & Travel page."
  },
  {
    label: "Visa",
    answer: "It depends on your nationality, so please check early on the Malaysian Immigration Department website (imi.gov.my). All foreign visitors must also submit the free Malaysia Digital Arrival Card (MDAC) within 3 days before arrival. Details are on the Delegates page."
  },
  {
    label: "Who can attend",
    answer: "APC 2027 is open to AIESEC members who are potentials for MCP, MCVP, LCP and LCVP roles."
  },
  {
    label: "Fees",
    answer: "The Early Bird fee is 310 USD, limited to 50 slots. It includes meals, accommodation, conference materials and logistics. See the Delegates page for the latest details."
  },
  {
    label: "Payment",
    answer: "After your MCP approves your registration, you get an email with the payment instructions within 3 days. Follow the early bird registration policy & bank guide linked on the Delegates page."
  },
  {
    label: "Program",
    answer: "Expect an Opening Ceremony, World's Largest Lesson, Malaysia Cultural Night, Global Village and learning sessions. The full agenda will be posted on the Program page."
  },
  {
    label: "Weather",
    answer: "Hot and humid, around 24 to 33°C, with afternoon showers common. Pack light clothes and a compact umbrella."
  },
  {
    label: "Contact us",
    answer: "For general enquiries and delegate support, email apc-2027-cc-ds-team@aiesec.my. For partnerships, email apc-2027-sales-team@aiesec.my. You can also follow us on Instagram @aiesec.apconference."
  }
];

const tepiToggle = document.getElementById("tepiBotToggle");
const chatWindow = document.getElementById("chatWindow");
const chatClose = document.getElementById("chatClose");
const chatBody = document.getElementById("chatBody");
const quickReplies = document.getElementById("quickReplies");

if (tepiToggle && chatWindow && chatClose && chatBody && quickReplies) {
  FAQ.forEach((item) => {
    const btn = document.createElement("button");
    btn.textContent = item.label;
    btn.addEventListener("click", () => {
      addBubble(item.label, true);
      addBubble(item.answer, false);
    });
    quickReplies.appendChild(btn);
  });

  function addBubble(text, isUser) {
    const bubble = document.createElement("div");
    bubble.className = isUser ? "chat-bubble chat-bubble--user" : "chat-bubble";
    bubble.textContent = text;
    chatBody.insertBefore(bubble, quickReplies);
    chatBody.scrollTop = chatBody.scrollHeight;
  }

  tepiToggle.addEventListener("click", () => {
    chatWindow.hidden = !chatWindow.hidden;
  });

  chatClose.addEventListener("click", () => {
    chatWindow.hidden = true;
  });
}


/* =========================================================
   Photos: */
(function () {
  const EXTS = ["jpg", "jpeg", "png", "webp", "JPG", "PNG"];
  function find(path, found) {
    const base = path.replace(/\.[a-z]+$/i, "");
    let i = 0;
    (function next() {
      if (i >= EXTS.length) return;
      const url = new URL(base + "." + EXTS[i++], document.baseURI).href;
      const probe = new Image();
      probe.onload = function () { found(url); };
      probe.onerror = next;
      probe.src = url;
    })();
  }
  document.querySelectorAll("[data-photo]").forEach(function (el) {
    find(el.getAttribute("data-photo"), function (url) {
      el.style.setProperty("--photo", 'url("' + url + '")');
      el.classList.add("has-photo");
      const hero = el.closest(".hero");
      if (hero) hero.classList.add("has-photo");
      const hlCard = el.closest(".hl__card");
      if (hlCard) hlCard.classList.add("has-photo");
      const gallery = el.closest("[data-gallery]");
      if (gallery) gallery.hidden = false;
    });
  });
  // Tepi mascot icon: put it at assets/tepi/tepi.png (or .webp / .jpg)
  find("assets/tepi/tepi.png", function (url) {
    const root = document.documentElement;
    root.style.setProperty("--tepi-icon", 'url("' + url + '")');
    root.classList.add("has-tepi");
  });
  // Optional separate Tepi picture just for the flip cards on the About page: assets/tepi/tepi-flip.png
  find("assets/tepi/tepi-flip.png", function (url) {
    const root = document.documentElement;
    root.style.setProperty("--tepi-flip", 'url("' + url + '")');
    root.classList.add("has-tepi-flip");
  });
  document.querySelectorAll("img[data-photo-img]").forEach(function (img) {
    find(img.getAttribute("data-photo-img"), function (url) { img.src = url; img.hidden = false; });
  });
})();


/* Highlights carousel: the arrow buttons scroll one card at a time */
(function () {
  const track = document.querySelector(".hl__track");
  if (!track) return;
  function step(dir) {
    const card = track.querySelector(".hl__card");
    track.scrollBy({ left: dir * (card.offsetWidth + 18), behavior: "smooth" });
  }
  document.querySelector(".hl__btn--prev").addEventListener("click", function () { step(-1); });
  document.querySelector(".hl__btn--next").addEventListener("click", function () { step(1); });
})();


/* Flip cards */
document.querySelectorAll(".flip").forEach(function (card) {
  card.addEventListener("click", function () {
    const on = card.classList.toggle("is-flipped");
    card.setAttribute("aria-pressed", on ? "true" : "false");
  });
});


/* Home hero video */
(function () {
  const video = document.getElementById("heroVideo");
  if (!video) return;
  const pause = document.getElementById("heroPause");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const saveData = navigator.connection && navigator.connection.saveData;

  if (saveData) { video.removeAttribute("autoplay"); video.preload = "none"; video.querySelectorAll("source").forEach(function (s) { s.remove(); }); video.load(); return; }

  video.addEventListener("playing", function () {
    video.classList.add("is-playing");
    if (pause) pause.hidden = false;
  });
  if (reduce) { video.pause(); video.removeAttribute("autoplay"); }

  if (pause) {
    pause.addEventListener("click", function () {
      if (!video.classList.contains("is-playing")) return; // no video: the slideshow handles this button
      if (video.paused) { video.play(); pause.setAttribute("aria-label", "Pause background video"); }
      else { video.pause(); pause.setAttribute("aria-label", "Play background video"); }
    });
  }
})();


/* Tepi construction video */
(function () {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.querySelectorAll("video.soon__video").forEach(function (v) { // only real videos; a GIF <img> needs no handler
    if (reduce) { v.pause(); v.removeAttribute("autoplay"); }
    v.style.cursor = "pointer";
    v.addEventListener("click", function () { if (v.paused) v.play(); else v.pause(); });
  });
})();


/* Home hero slideshow*/
(function () {
  const slides = Array.prototype.slice.call(document.querySelectorAll(".hero__slide"));
  if (!slides.length) return;
  const pauseBtn = document.getElementById("heroPause");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const saveData = navigator.connection && navigator.connection.saveData;
  let index = -1, paused = false;

  function loaded() { return slides.filter(function (s) { return s.classList.contains("has-photo"); }); }
  function show(i) {
    const list = loaded();
    if (!list.length) return;
    index = i % list.length;
    slides.forEach(function (s) { s.classList.remove("is-active"); });
    list[index].classList.add("is-active");
    if (list.length > 1 && pauseBtn) pauseBtn.hidden = false;
  }
  function next() { if (!paused && !reduce && !saveData) show(index + 1); }

  // The pictures are found one by one, so wait a moment, then start with the first one that loaded
  let tries = 0;
  const starter = setInterval(function () {
    tries++;
    if (loaded().length) { clearInterval(starter); show(0); setTimeout(function () { show(0); }, 0); }
    if (tries > 20) clearInterval(starter);
  }, 250);
  setInterval(function () { if (index >= 0) next(); }, 5000);

  // Pause button: also pauses the slideshow
  if (pauseBtn) {
    pauseBtn.addEventListener("click", function () {
      const video = document.getElementById("heroVideo");
      const videoRunning = video && video.classList.contains("is-playing");
      if (!videoRunning) {
        paused = !paused;
        pauseBtn.setAttribute("aria-label", paused ? "Play background slideshow" : "Pause background slideshow");
      }
    });
  }
})();

/* ---------- 6. Background music ---------- */
(function () {
  const SRC = "assets/audio/bgm.mp3";
  const VOLUME = 0.3; // 0 (silent) to 1 (full)
  const audio = new Audio();
  audio.src = SRC;
  audio.loop = true;
  audio.volume = VOLUME;
  audio.preload = "auto";

  let choice = "";
  try { choice = localStorage.getItem("apcMusic") || ""; } catch (e) {}
  let wantOn = choice !== "off";
  let btn = null;

  function save(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function render() {
    if (!btn) return;
    const playing = !audio.paused;
    btn.setAttribute("aria-pressed", playing ? "true" : "false");
    btn.setAttribute("aria-label", playing ? "Turn background music off" : "Turn background music on");
    btn.classList.toggle("is-on", playing);
  }
  function tryPlay() {
    if (!wantOn) return Promise.resolve();
    return audio.play().then(render).catch(function () { /* blocked until the visitor taps */ });
  }

  audio.addEventListener("error", function () { if (btn) btn.remove(); btn = null; });
  audio.addEventListener("loadedmetadata", function () {
    let t = 0;
    try { t = Number(sessionStorage.getItem("apcMusicTime") || 0); } catch (e) {}
    if (t > 0 && audio.duration && t < audio.duration) audio.currentTime = t;
  });
  setInterval(function () {
    if (!audio.paused) { try { sessionStorage.setItem("apcMusicTime", String(audio.currentTime)); } catch (e) {} }
  }, 1000);
  window.addEventListener("pagehide", function () {
    try { sessionStorage.setItem("apcMusicTime", String(audio.currentTime)); } catch (e) {}
  });

  btn = document.createElement("button");
  btn.type = "button";
  btn.className = "music-btn";
  btn.innerHTML =
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M11 5 6 9H2v6h4l5 4V5z"/><path class="music-btn__waves" d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>' +
    '<path class="music-btn__mute" d="m16 9 6 6M22 9l-6 6"/></svg>';
  btn.addEventListener("click", function (e) {
    e.stopPropagation();
    if (audio.paused) { wantOn = true; save("apcMusic", "on"); audio.play().then(render).catch(render); }
    else { wantOn = false; save("apcMusic", "off"); audio.pause(); render(); }
  });
  document.body.appendChild(btn);
  render();

  // Start by itself if the browser allows; otherwise on the first tap, click or key press
  tryPlay();
  function firstTouch(e) {
    if (btn && btn.contains(e.target)) return;
    if (audio.paused) tryPlay();
    if (!audio.paused) {
      ["pointerdown", "keydown", "touchstart"].forEach(function (n) { document.removeEventListener(n, firstTouch, true); });
    }
  }
  ["pointerdown", "keydown", "touchstart"].forEach(function (n) { document.addEventListener(n, firstTouch, true); });
  audio.addEventListener("play", render);
  audio.addEventListener("pause", render);
})();


/* ---------- 7. Visitor statistics (Umami, no cookies) ---------- */
(function () {
  const WEBSITE_ID = "c5fcf9ae-992f-4fda-a119-2205b1dd1481";
  const DOMAINS = "joleneding05.github.io,apc2027.aiesec.my";
  if (!document.querySelector('script[data-website-id="' + WEBSITE_ID + '"]')) {
    const s = document.createElement("script");
    s.defer = true;
    s.src = "https://cloud.umami.is/script.js";
    s.setAttribute("data-website-id", WEBSITE_ID);
    s.setAttribute("data-domains", DOMAINS);
    s.setAttribute("data-do-not-track", "true");
    document.head.appendChild(s);
  }

  function track(name, data) {
    try { if (window.umami && typeof window.umami.track === "function") window.umami.track(name, data); } catch (e) {}
  }
  const page = function () { return (location.pathname.split("/").pop() || "index.html").replace(".html", "") || "index"; };


  const RULES = [
    ['a[href*="delegates.html#register"]', "click-register"],
    ["#proposalLink", "click-view-proposal"],
    ["#bookLink, #bookLink2", "click-book-meeting"],
    ['a[href^="mailto:apc-2027-sales-team"]', "click-email-sales"],
    ['a[href^="mailto:apc-2027-cc-ds-team"]', "click-email-delegate-support"],
    [".hl__more", "click-highlight-see-more"],
    [".sponsors__more", "click-become-partner"],
    [".footer__social", "click-social-link"],
    ["#lnkPrivacyNotice, #lnkPrivacyPolicy, #lnkCookies", "click-legal-link"],
    ["#tepiBotToggle", "click-open-chatbot"],
    ["#demoFile + *, .pt-demo__pick", "click-logo-demo"],
    ["[data-zoom]", "click-partner-slide"],
    ["#regSubmit", "click-registration-next"],
    ["#regSubmit2", "click-registration-submit"],
    [".music-btn", "click-music-button"]
  ];

  document.addEventListener("click", function (e) {
    const el = e.target.closest && e.target.closest("a, button, label");
    if (!el) return;
    for (let i = 0; i < RULES.length; i++) {
      if (el.matches(RULES[i][0])) {
        const data = { page: page() };
        if (RULES[i][1] === "click-highlight-see-more") {
          const h = el.closest("article") && el.closest("article").querySelector("h3");
          if (h) data.highlight = h.textContent.trim();
        }
        track(RULES[i][1], data);
        return;
      }
    }
  }, true);
})();
