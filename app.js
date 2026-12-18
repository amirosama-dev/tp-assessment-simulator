/* ============================================================================
   TELEPERFORMANCE-STYLE ASSESSMENT SIMULATOR — MAIN ENGINE (100% CLEAN ENGLISH)
   Amir Interview Podcast (@AmirInterviewPodcast)
   ============================================================================ */

(function () {
  "use strict";

  const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwh_DKtkw5Hi8ngRBL4ZDx6wEkUO3nrKK9sMpAIUKxkxN7LTkRNq1SdMV6PVfnJyvZ2/exec";
  const PUBLIC_SIMULATOR_URL = "https://amirosama-dev.github.io/tp-assessment-simulator/";
  const VIP_STORAGE_KEY = "amir_vip_unlocked_v1";
  const GROUP_PROMO_HASH = "v1_056baa5b";
  const GROUP_PROMO_EXPIRES_MS = Date.parse("2026-12-15T00:00:00+02:00");
  const PAID_VIP_HASHES = new Set(["v1_41bbb672"]);

  function hashVipCode(raw) {
    const clean = String(raw || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!clean) return "";
    const s = "AIP26::" + clean;
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return "v1_" + h.toString(16).padStart(8, "0");
  }
  function isVipUnlocked() {
    if (window.location.search.indexOf("preview=free") !== -1) return false;
    const v = safeGet(VIP_STORAGE_KEY, null);
    if (v === true) return true;
    if (v && typeof v === "object" && (v.tier === "paid" || v.tier === "promo")) return true;
    return false;
  }
  function tryUnlockVipCode(raw) {
    const h = hashVipCode(raw);
    if (PAID_VIP_HASHES.has(h)) {
      safeSet(VIP_STORAGE_KEY, { tier: "paid" });
      updateVipUi();
      return "ok";
    }
    if (h === GROUP_PROMO_HASH) {
      if (Date.now() < GROUP_PROMO_EXPIRES_MS) {
        safeSet(VIP_STORAGE_KEY, { tier: "promo", activatedAt: Date.now() });
        updateVipUi();
        return "ok";
      }
      return "expired";
    }
    return "invalid";
  }

  const WEIGHTS = {
    conversation: 25,
    clozeRepeat: 25,
    openSpeaking: 25,
    emailTyping: 25,
  };

  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  const IS_MOBILE = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");

  function safeGet(k, fallback) {
    try {
      const v = window.localStorage.getItem(k);
      return v ? JSON.parse(v) : fallback;
    } catch (_) {
      return fallback;
    }
  }
  function safeSet(k, v) {
    try { window.localStorage.setItem(k, JSON.stringify(v)); } catch (_) {}
  }

  const state = {
    candidate: { name: "", email: "", phone: "" },
    formKey: "A",
    form: null,
    micCalibrated: false,
    micStream: null,
    audioCtx: null,
    analyser: null,
    meterRaf: null,
    examStartMs: 0,
    examTimerId: null,
    itemTimerId: null,
    activeAudio: null,
    voiceSession: null,

    sectionIdx: 0,
    phase: "intro",
    itemIdx: 0,
    retryUsed: {},

    convResults: [],
    clozeResults: [],
    openResults: [],
    emailResult: null,
    finalReport: null,
  };

  const SECTIONS = [
    { key: "conversation", num: 1, title: "Section 1: Interactive Conversation", desc: "Listen to each line from the speaker and reply naturally aloud across 5 turns." },
    { key: "clozeRepeat", num: 2, title: "Section 2: Fill Missing Word & Repeat", desc: "Each audio clip contains a tone replacing one missing word. Repeat the complete sentence aloud with the missing word filled in." },
    { key: "openSpeaking", num: 3, title: "Section 3: Open Speaking", desc: "Respond aloud to two open topics within the time limit." },
    { key: "emailTyping", num: 4, title: "Section 4: Email Writing & Typing Speed", desc: "Write a complete professional email within 4 minutes. Typing speed (target 30+ WPM) and email quality are both scored." },
  ];

  function $(id) { return document.getElementById(id); }

  function showToast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove("show"), 2600);
  }

  function showScreen(id) {
    document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
    $(id).classList.add("active");
    $("topbar-meta").style.display = id === "screen-exam" ? "flex" : "none";
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatMMSS(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = String(Math.floor(s / 60)).padStart(2, "0");
    const r = String(s % 60).padStart(2, "0");
    return `${m}:${r}`;
  }

  function stopItemTimersAndAudio() {
    if (state.itemTimerId) {
      clearInterval(state.itemTimerId);
      state.itemTimerId = null;
    }
    if (state.activeAudio) {
      try { state.activeAudio.pause(); state.activeAudio.currentTime = 0; } catch (_) {}
      state.activeAudio = null;
    }
    if (state.meterRaf) {
      cancelAnimationFrame(state.meterRaf);
      state.meterRaf = null;
    }
  }

  function pickRandomForm(forceExclude) {
    if (!isVipUnlocked()) {
      state.formKey = "A";
      state.form = window.TP_FORMS["A"];
      updateCompletedNote();
      return;
    }
    const all = ["A", "B", "C"];
    const completed = safeGet("amir_tp_completed_forms_v1", []);
    let pool = all.filter((f) => !completed.includes(f) && f !== forceExclude);
    if (pool.length === 0) pool = all.filter((f) => f !== forceExclude);
    const chosen = pool[Math.floor(Math.random() * pool.length)] || "A";
    state.formKey = chosen;
    state.form = window.TP_FORMS[chosen];
    updateCompletedNote();
  }

  function updateVipUi() {
    const vip = isVipUnlocked();
    const bar = $("vip-bar");
    const badge = $("vip-status-badge");
    const row = $("vip-input-row");
    const pb = $("fl-pill-b");
    const pc = $("fl-pill-c");
    if (bar && badge && row) {
      bar.classList.toggle("unlocked", vip);
      badge.classList.toggle("unlocked", vip);
      badge.textContent = vip ? "✓ VIP Unlocked — Forms A, B & C" : "Free Access: Form A";
      row.style.display = vip ? "none" : "flex";
    }
    if (pb && pc) {
      pb.className = "fl-pill " + (vip ? "open" : "locked");
      pc.className = "fl-pill " + (vip ? "open" : "locked");
      pb.textContent = vip ? "✓ Form B (VIP)" : "🔒 Form B";
      pc.textContent = vip ? "✓ Form C (VIP)" : "🔒 Form C";
    }
    updateCompletedNote();
  }

  function updateCompletedNote() {
    const completed = safeGet("amir_tp_completed_forms_v1", []);
    const note = $("completed-forms-note");
    if (!note) return;
    if (!isVipUnlocked()) {
      note.textContent = completed.includes("A")
        ? "Form A completed • Enter a VIP Code to unlock Form B & Form C"
        : "Free Tier: Form A • Unlock Form B & C with a VIP Code";
      return;
    }
    if (completed.length === 0) {
      note.textContent = "VIP Active: All 3 forms (A, B, C) unlocked";
    } else if (completed.length < 3) {
      note.textContent = `VIP Active • Completed: ${completed.map((x) => "Form " + x).join(", ")} • Unseen form assigned next`;
    } else {
      note.textContent = "VIP Active • All 3 forms completed • Retake anytime";
    }
  }

  function checkBrowserCompatibility() {
    const ua = navigator.userAgent || "";
    const isAndroid = /Android/i.test(ua);
    const isIOS = /iPhone|iPad|iPod/i.test(ua);
    const isInApp = /(FBAN|FBAV|Instagram|WhatsApp|Line|Snapchat|BytedanceWebview|Musical_ly|TikTok|\bwv\b)/i.test(ua);
    const isAltAndroid = isAndroid && /(SamsungBrowser|OPR|Opera|Firefox|UCBrowser|MiuiBrowser|DuckDuckGo|YaBrowser)/i.test(ua);
    const box = $("browser-warning");
    if (!box) return;

    if (isAndroid && (isInApp || isAltAndroid || !SpeechRec)) {
      const stripped = window.location.href.replace(/^https?:\/\//i, "");
      const intentUrl = `intent://${stripped}#Intent;scheme=https;package=com.android.chrome;end`;
      box.style.display = "block";
      box.innerHTML =
        `<div style="font-weight:800; margin-bottom:6px;">Google Chrome Required for Accurate Voice Scoring</div>` +
        `<div style="margin-bottom:10px; font-size:0.86rem;">In-app or alternative Android browsers often block microphone recognition. Tap below to switch directly to Google Chrome:</div>` +
        `<a href="${intentUrl}" class="btn btn-gold-cta" style="width:100%; text-decoration:none; padding:11px 14px; display:inline-flex; justify-content:center;">🚀 Open in Google Chrome (1 Tap) →</a>` +
        `<div style="margin-top:8px; font-size:0.78rem; opacity:0.82;">If the button does not switch automatically, tap the top-corner menu (⋮) → <b>Open in Chrome</b>.</div>`;
    } else if (isIOS && (isInApp || !SpeechRec)) {
      box.style.display = "block";
      box.innerHTML =
        `<b>Safari Required on iPhone:</b> In-app browsers block microphone access. Tap the <b>⋯</b> or <b>Safari compass</b> icon at the corner and select <b>Open in Safari</b>.`;
    } else if (!SpeechRec) {
      box.style.display = "block";
      box.innerHTML =
        `<b>Unsupported Browser:</b> Voice scoring requires <b>Google Chrome</b>, <b>Microsoft Edge</b>, or <b>Safari</b>. Copy this link and open it in Chrome.`;
    } else {
      box.style.display = "none";
    }
  }

  function releaseMicStream() {
    if (state.micStream) {
      try { state.micStream.getTracks().forEach((t) => t.stop()); } catch (_) {}
      state.micStream = null;
    }
    if (state.audioCtx) {
      try { state.audioCtx.close(); } catch (_) {}
      state.audioCtx = null;
      state.analyser = null;
    }
  }

  async function ensureMicStream() {
    if (IS_MOBILE) return null; // Android/iOS OS locks mic exclusively if getUserMedia runs alongside SpeechRecognition!
    if (state.micStream && state.micStream.active) return state.micStream;
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    state.micStream = stream;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      state.audioCtx = new AudioCtx();
      const src = state.audioCtx.createMediaStreamSource(stream);
      state.analyser = state.audioCtx.createAnalyser();
      state.analyser.fftSize = 256;
      src.connect(state.analyser);
    }
    return stream;
  }

  function startMobileMeter(barId, getPulse) {
    if (state.meterRaf) cancelAnimationFrame(state.meterRaf);
    const bar = $(barId);
    if (!bar) return;
    let t = 0;
    const tick = () => {
      t += 0.12;
      const base = getPulse ? getPulse() : 20;
      const wave = Math.round(base + Math.sin(t) * 10);
      bar.style.width = Math.min(96, Math.max(8, wave)) + "%";
      state.meterRaf = requestAnimationFrame(tick);
    };
    state.meterRaf = requestAnimationFrame(tick);
  }

  function startVolumeMeter(barId, onFrame) {
    if (state.meterRaf) cancelAnimationFrame(state.meterRaf);
    const bar = $(barId);
    if (!state.analyser || !bar) return;
    const data = new Uint8Array(state.analyser.frequencyBinCount);
    const tick = () => {
      state.analyser.getByteTimeDomainData(data);
      let sumSq = 0;
      for (let i = 0; i < data.length; i++) {
        const v = (data[i] - 128) / 128;
        sumSq += v * v;
      }
      const rms = Math.sqrt(sumSq / data.length);
      const pct = Math.min(100, Math.max(3, Math.round(rms * 380)));
      bar.style.width = pct + "%";
      if (onFrame) onFrame(rms);
      state.meterRaf = requestAnimationFrame(tick);
    };
    state.meterRaf = requestAnimationFrame(tick);
  }

  function createVoiceSession(opts) {
    const { targetText, onLiveUpdate, meterBarId } = opts || {};
    let active = false;
    let startTs = 0;
    let committedSegments = [];
    let currentRunFinals = {};
    let latestInterim = "";
    let confValues = [];
    let totalFrames = 0;
    let voicedFrames = 0;
    let rec = null;
    let restartTimer = null;
    let lastError = "";
    let mobilePulse = 22;
    let lastSpeechMs = 0;

    function allFinals() {
      const keys = Object.keys(currentRunFinals).map(Number).sort((a, b) => a - b);
      return committedSegments.concat(keys.map((k) => currentRunFinals[k]));
    }

    function buildBestTranscript() {
      const parts = allFinals().map((alts) => {
        if (!targetText || alts.length <= 1) return alts[0].transcript;
        let best = alts[0].transcript;
        let bestHits = -1;
        const targetSet = new Set(window.TpGrader.tokenize(targetText));
        alts.forEach((a) => {
          const toks = window.TpGrader.tokenize(a.transcript);
          const hits = toks.filter((w) => targetSet.has(w)).length;
          if (hits > bestHits) { bestHits = hits; best = a.transcript; }
        });
        return best;
      });
      if (latestInterim.trim()) parts.push(latestInterim.trim());
      return parts.join(" ").replace(/\s+/g, " ").trim();
    }

    function spawnRec() {
      if (!SpeechRec) return null;
      const r = new SpeechRec();
      r.lang = "en-US";
      r.continuous = !IS_MOBILE;
      r.interimResults = true;
      r.maxAlternatives = IS_MOBILE ? 1 : 3;

      r.onsoundstart = () => { mobilePulse = 48; lastSpeechMs = Date.now(); };
      r.onspeechstart = () => { mobilePulse = 68; lastSpeechMs = Date.now(); };
      r.onspeechend = () => { mobilePulse = 24; };

      r.onresult = (ev) => {
        lastSpeechMs = Date.now();
        mobilePulse = 78;
        let interim = "";
        for (let i = 0; i < ev.results.length; i++) {
          const res = ev.results[i];
          if (res.isFinal) {
            if (!currentRunFinals[i]) {
              const alts = [];
              for (let a = 0; a < res.length; a++) {
                alts.push({
                  transcript: res[a].transcript || "",
                  confidence: typeof res[a].confidence === "number" ? res[a].confidence : 0.88,
                });
              }
              if (alts.length > 0) {
                currentRunFinals[i] = alts;
                if (alts[0].confidence > 0) confValues.push(alts[0].confidence);
              }
            }
          } else {
            interim += (res[0] ? res[0].transcript : "") + " ";
          }
        }
        latestInterim = interim.trim();
        if (onLiveUpdate) onLiveUpdate(buildBestTranscript());
      };

      r.onerror = (ev) => {
        const code = ev && ev.error ? ev.error : "";
        if (code && code !== "no-speech" && code !== "aborted") {
          lastError = code;
        }
        if (code === "not-allowed" || code === "service-not-allowed") {
          active = false;
          showToast("Microphone permission blocked. Allow mic access in Chrome site settings.");
        } else if (code === "audio-capture") {
          showToast("Microphone busy — close other apps or Bluetooth audio and try again.");
        } else if (code === "network") {
          showToast("Speech service needs a stable internet connection.");
        }
      };

      r.onend = () => {
        const keys = Object.keys(currentRunFinals).map(Number).sort((a, b) => a - b);
        keys.forEach((k) => committedSegments.push(currentRunFinals[k]));
        currentRunFinals = {};
        if (active) {
          clearTimeout(restartTimer);
          restartTimer = setTimeout(() => {
            if (!active) return;
            rec = spawnRec();
            if (rec) { try { rec.start(); } catch (_) {} }
          }, IS_MOBILE ? 140 : 60);
        }
      };
      return r;
    }

    return {
      async start() {
        active = true;
        startTs = Date.now();
        committedSegments = [];
        currentRunFinals = {};
        latestInterim = "";
        confValues = [];
        totalFrames = 0;
        voicedFrames = 0;
        lastError = "";
        mobilePulse = 24;
        lastSpeechMs = 0;

        if (IS_MOBILE) {
          releaseMicStream();
          rec = spawnRec();
          if (rec) {
            try { rec.start(); } catch (err) { lastError = String(err && err.name || "start-failed"); }
          }
          if (meterBarId) {
            startMobileMeter(meterBarId, () => {
              const speakingNow = Date.now() - lastSpeechMs < 900;
              totalFrames++;
              if (speakingNow) voicedFrames++;
              return speakingNow ? mobilePulse : 22;
            });
          }
          return;
        }

        await ensureMicStream();
        if (!active) return;
        if (meterBarId) {
          startVolumeMeter(meterBarId, (rms) => {
            totalFrames++;
            if (rms > 0.018) voicedFrames++;
          });
        }
        rec = spawnRec();
        if (rec) { try { rec.start(); } catch (_) {} }
      },
      async stopAndFlush() {
        active = false;
        clearTimeout(restartTimer);
        if (state.meterRaf) { cancelAnimationFrame(state.meterRaf); state.meterRaf = null; }
        if (meterBarId && $(meterBarId)) { $(meterBarId).style.width = "4%"; }
        if (rec) { try { rec.stop(); } catch (_) {} }
        await new Promise((resolve) => setTimeout(resolve, IS_MOBILE ? 600 : 750));
        const durationSec = Math.max(0.5, (Date.now() - startTs) / 1000);
        const transcript = buildBestTranscript();
        const avgConfidence = confValues.length
          ? confValues.reduce((a, b) => a + b, 0) / confValues.length
          : 0.87;
        const voicedRatio = IS_MOBILE
          ? (transcript.trim() ? Math.max(0.55, totalFrames > 0 ? voicedFrames / totalFrames : 0.65) : 0.1)
          : (totalFrames > 0 ? voicedFrames / totalFrames : 0.6);
        return { transcript, avgConfidence, durationSec, voicedRatio, lastError };
      },
      isActive() { return active; },
    };
  }

  // ---------------- SCREEN 1: REGISTRATION ----------------
  $("entry-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("cand-name").value.trim();
    const email = $("cand-email").value.trim();
    const phone = $("cand-phone").value.trim();
    if (!name || name.length < 2) { showToast("Please enter your full name."); return; }
    if (email && (!email.includes("@") || !email.includes("."))) { showToast("Please enter a valid email address."); return; }
    if (!phone || phone.replace(/\D/g, "").length < 8) { showToast("Please enter a valid phone number."); return; }
    const vipInput = $("vip-code-input");
    if (!isVipUnlocked() && vipInput && vipInput.value.trim()) {
      const codeStatus = tryUnlockVipCode(vipInput.value.trim());
      if (codeStatus !== "ok") {
        showToast(codeStatus === "expired"
          ? "This group promo code expired at 12:00 AM. Unlock Form B & C for 99 EGP or leave blank for Free Form A."
          : "Invalid VIP code. Leave blank to continue with Free Form A.");
        return;
      }
      vipInput.value = "";
      showToast("VIP Access Unlocked — Forms A, B & C are now available!");
    }
    state.candidate = { name, email, phone };
    pickRandomForm(null);
    state.sessionId = newSessionId("tp");
    syncStartLead();
    $("assigned-form-label").textContent = state.form.label;
    $("hud-form").textContent = state.form.code;
    showScreen("screen-mic");
  });

  $("btn-unlock-vip").addEventListener("click", () => {
    const inp = $("vip-code-input");
    const val = (inp && inp.value || "").trim();
    if (!val) { showToast("Enter your VIP Access Code first."); return; }
    const status = tryUnlockVipCode(val);
    if (status === "ok") {
      inp.value = "";
      showToast("VIP Unlocked! Forms A, B & C are now open.");
    } else if (status === "expired") {
      showToast("This limited-time group code expired at 12:00 AM. Unlock Form B & C for 99 EGP!");
      openVipModal("buy");
    } else {
      showToast("Invalid VIP code. Check the code in Amir's WhatsApp Group.");
    }
  });

  // ---------------- SCREEN 2: AUDIO & MIC CHECK ----------------
  $("btn-back-entry").addEventListener("click", () => {
    if (state.voiceSession && state.voiceSession.isActive()) state.voiceSession.stopAndFlush();
    showScreen("screen-entry");
  });

  $("btn-test-speaker").addEventListener("click", () => {
    const sampleUrl = state.form ? state.form.clozeRepeat[0].audio : "audio/cl_a1.mp3";
    stopItemTimersAndAudio();
    const a = new Audio(sampleUrl);
    state.activeAudio = a;
    $("speaker-status").textContent = "Playing...";
    a.onended = () => { $("speaker-status").textContent = "Audio OK"; };
    a.onerror = () => { $("speaker-status").textContent = "Playback error"; };
    a.play().catch(() => { $("speaker-status").textContent = "Tap again"; });
  });

  let micTestSession = null;
  let micTestTimeout = null;

  $("btn-test-mic").addEventListener("click", async () => {
    if (!SpeechRec) { showToast("Open this page in Chrome, Edge, or Safari for voice evaluation."); return; }
    stopItemTimersAndAudio();
    $("btn-test-mic").style.display = "none";
    $("btn-stop-mic-test").style.display = "inline-flex";
    const out = $("mic-test-output");
    out.style.display = "block";
    out.textContent = "Listening... speak now";

    try {
      micTestSession = createVoiceSession({
        targetText: "Hello my name is ready to start the English assessment",
        meterBarId: "mic-test-meter",
        onLiveUpdate: (txt) => {
          const ok = window.TpGrader.tokenize(txt).length >= 2;
          if (ok) {
            state.micCalibrated = true;
            $("btn-begin-exam").disabled = false;
          }
          out.innerHTML = ok
            ? `✅ <b>Microphone ready!</b> Heard: <i>"${escapeHtml(txt)}"</i>`
            : `<b>Heard:</b> "${escapeHtml(txt)}"`;
        },
      });
      await micTestSession.start();
      clearTimeout(micTestTimeout);
      micTestTimeout = setTimeout(() => finishMicTest(), 10000);
    } catch (_) {
      $("btn-test-mic").style.display = "inline-flex";
      $("btn-stop-mic-test").style.display = "none";
      out.textContent = "Microphone access denied. Enable mic permission in browser settings.";
    }
  });

  $("btn-stop-mic-test").addEventListener("click", () => finishMicTest());

  async function finishMicTest() {
    clearTimeout(micTestTimeout);
    if (!micTestSession) return;
    const sess = micTestSession;
    micTestSession = null;
    $("btn-stop-mic-test").disabled = true;
    const res = await sess.stopAndFlush();
    $("btn-stop-mic-test").disabled = false;
    $("btn-stop-mic-test").style.display = "none";
    $("btn-test-mic").style.display = "inline-flex";

    const out = $("mic-test-output");
    if (window.TpGrader.tokenize(res.transcript).length >= 2) {
      state.micCalibrated = true;
      $("btn-begin-exam").disabled = false;
      out.innerHTML = `✅ <b>Microphone ready.</b> Captured: <i>"${escapeHtml(res.transcript)}"</i>`;
    } else if (res.lastError === "not-allowed" || res.lastError === "service-not-allowed") {
      out.innerHTML = `⚠️ <b>Microphone permission blocked.</b> Tap the lock/settings icon next to the URL, allow Microphone, and reload.`;
    } else if (res.lastError === "audio-capture") {
      out.innerHTML = `⚠️ <b>Microphone is busy in another app or Bluetooth device.</b> Close background apps, switch off Bluetooth, and tap Start Mic Test again.`;
    } else if (res.lastError === "network") {
      out.innerHTML = `⚠️ <b>Voice recognition needs a stable internet connection.</b> Check Wi-Fi/data and try again.`;
    } else {
      out.innerHTML = `⚠️ <b>No clear speech detected.</b> Speak clearly into your phone mic in <b>Google Chrome</b> (if using WhatsApp/FB browser, tap ⋮ → Open in Chrome).`;
    }
  }

  $("btn-begin-exam").addEventListener("click", () => startNewExamSession());

  // ---------------- EXAM ENGINE ----------------
  function startNewExamSession() {
    stopItemTimersAndAudio();
    state.sectionIdx = 0;
    state.phase = "intro";
    state.itemIdx = 0;
    state.retryUsed = {};
    state.convResults = [];
    state.clozeResults = [];
    state.openResults = [];
    state.emailResult = null;
    state.finalReport = null;

    state.examStartMs = Date.now();
    clearInterval(state.examTimerId);
    const budgetSec = 20 * 60;
    state.examTimerId = setInterval(() => {
      const elapsed = Math.floor((Date.now() - state.examStartMs) / 1000);
      const left = budgetSec - elapsed;
      const el = $("hud-timer");
      if (left >= 0) {
        el.textContent = "⏱ " + formatMMSS(left);
        el.classList.toggle("warn", left <= 180);
      } else {
        el.textContent = "⏱ +" + formatMMSS(Math.abs(left));
        el.classList.add("warn");
      }
    }, 1000);

    showScreen("screen-exam");
    renderCurrentStage();
  }

  function updateExamProgress() {
    const sec = SECTIONS[state.sectionIdx];
    $("hud-section").textContent = `Section ${sec.num}/4`;
    $("exam-step-label").textContent = sec.title;
    const pct = Math.min(99, Math.round((state.sectionIdx / SECTIONS.length) * 100));
    $("exam-progress-pct").textContent = `${pct}%`;
    $("exam-progress-fill").style.width = `${pct}%`;
  }

  function renderCurrentStage() {
    stopItemTimersAndAudio();
    updateExamProgress();
    const sec = SECTIONS[state.sectionIdx];
    if (state.phase === "intro") {
      renderSectionIntro(sec);
      return;
    }
    if (sec.key === "conversation") renderConversationTurn();
    else if (sec.key === "clozeRepeat") renderClozeItem();
    else if (sec.key === "openSpeaking") renderOpenTopic();
    else if (sec.key === "emailTyping") renderEmailTask();
  }

  function renderSectionIntro(sec) {
    const icons = ["💬", "🔔", "🎙️", "⌨️"];
    const counts = [
      "5 Interactive Turns • 25 Points",
      "8 Audio Cloze Clips • 25 Points",
      "2 Open Topics • 25 Points",
      "4-Min Email + 30+ WPM • 25 Points",
    ];
    const extraLine = sec.key === "conversation"
      ? `<div class="prompt-card" style="text-align:left; max-width:600px; margin:12px auto;"><b>Scenario:</b> ${escapeHtml(state.form.conversation.title)}<br/><span class="muted">${escapeHtml(state.form.conversation.scenario)}</span></div>`
      : "";
    $("exam-stage").innerHTML = `
      <div class="section-intro">
        <div class="big-icon">${icons[state.sectionIdx]}</div>
        <div class="eyebrow">${counts[state.sectionIdx]}</div>
        <h2>${sec.title}</h2>
        <p class="muted" style="font-size:1rem; max-width:560px; margin:8px auto 16px;">${sec.desc}</p>
        ${extraLine}
        <button class="btn btn-primary btn-lg" id="btn-start-sec">Begin Section →</button>
      </div>
    `;
    $("btn-start-sec").addEventListener("click", () => {
      state.phase = "item";
      state.itemIdx = 0;
      renderCurrentStage();
    });
  }

  function advanceSection() {
    if (state.sectionIdx + 1 < SECTIONS.length) {
      state.sectionIdx++;
      state.phase = "intro";
      state.itemIdx = 0;
      renderCurrentStage();
    } else {
      finalizeAndScoreAll();
    }
  }

  // ---------------- SECTION 1: INTERACTIVE CONVERSATION (5 LIVE TURNS) ----------------
  function renderConversationTurn() {
    const conv = state.form.conversation;
    const turn = conv.turns[state.itemIdx];
    const retryKey = "cv_" + state.itemIdx;
    let played = false;
    let sess = null;
    let secs = 22;

    const historyHtml = state.convResults.map((r, idx) => `
      <div class="bubble bubble-caller"><b>${escapeHtml(conv.turns[idx].speaker)}:</b> ${escapeHtml(conv.turns[idx].text)}</div>
      <div class="bubble bubble-you"><b>You:</b> ${escapeHtml(r.transcript || "(No speech)")}</div>
    `).join("");

    $("exam-stage").innerHTML = `
      <div class="btn-row space-between">
        <span class="eyebrow">Interactive Conversation • Turn ${state.itemIdx + 1} / ${conv.turns.length}</span>
        <span class="timer-badge-lg" id="cv-timer">22s</span>
      </div>
      <h3>${escapeHtml(conv.title)}</h3>

      ${historyHtml ? `<div class="chat-log">${historyHtml}</div>` : ""}

      <div class="prompt-card" style="text-align:center;">
        <button class="btn btn-primary btn-lg" id="btn-cv-play">🔊 Listen to ${escapeHtml(turn.speaker)} (Turn ${state.itemIdx + 1})</button>
        <div id="cv-status" style="margin-top:14px; min-height:28px;"></div>
      </div>

      <div class="meter-wrap"><div class="meter-bar" id="cv-meter"></div></div>

      <div class="btn-row space-between">
        <button class="btn btn-secondary" id="btn-cv-retry" style="display:none;">🎙️ Retry Turn</button>
        <button class="btn btn-success btn-lg" id="btn-cv-submit" style="display:none;">Submit Reply →</button>
      </div>
    `;

    $("btn-cv-play").addEventListener("click", () => {
      if (played) return;
      played = true;
      $("btn-cv-play").disabled = true;
      $("btn-cv-play").textContent = `🔊 ${turn.speaker} speaking...`;
      const a = new Audio(turn.audio);
      state.activeAudio = a;
      a.onended = () => {
        $("btn-cv-play").textContent = `✔ Turn ${state.itemIdx + 1} Played`;
        $("cv-status").innerHTML = `<span class="pill">Get ready to reply...</span>`;
        setTimeout(() => {
          if (state.sectionIdx === 0 && state.phase === "item" && state.itemIdx === conv.turns.indexOf(turn)) {
            startTurnRec();
          }
        }, 900);
      };
      a.onerror = () => {
        played = false;
        $("btn-cv-play").disabled = false;
        $("btn-cv-play").textContent = `🔊 Listen to ${turn.speaker}`;
      };
      a.play().catch(() => {
        played = false;
        $("btn-cv-play").disabled = false;
      });
    });

    $("btn-cv-retry").addEventListener("click", () => startTurnRec());
    $("btn-cv-submit").addEventListener("click", () => submitTurn());

    async function startTurnRec() {
      $("btn-cv-retry").style.display = "none";
      $("btn-cv-submit").style.display = "inline-flex";
      $("cv-status").innerHTML = `<span class="rec-banner"><span class="rec-dot"></span> Recording your reply...</span>`;

      secs = 22;
      $("cv-timer").textContent = "22s";
      sess = createVoiceSession({ meterBarId: "cv-meter" });
      state.voiceSession = sess;
      await sess.start();

      state.itemTimerId = setInterval(() => {
        secs--;
        $("cv-timer").textContent = `${Math.max(0, secs)}s`;
        if (secs <= 0) submitTurn();
      }, 1000);
    }

    async function submitTurn() {
      stopItemTimersAndAudio();
      if (!sess) return;
      const activeSess = sess;
      sess = null;
      $("btn-cv-submit").disabled = true;
      $("cv-status").innerHTML = `<span class="muted">Processing...</span>`;

      const raw = await activeSess.stopAndFlush();
      if (window.TpGrader.tokenize(raw.transcript).length === 0 && !state.retryUsed[retryKey]) {
        state.retryUsed[retryKey] = true;
        $("cv-status").innerHTML = `<div class="alert-box warn">No speech detected. Retry your reply.</div>`;
        $("btn-cv-submit").disabled = false;
        $("btn-cv-submit").style.display = "none";
        $("btn-cv-retry").style.display = "inline-flex";
        return;
      }

      const graded = window.TpGrader.gradeConversationTurn(turn, raw.transcript, raw.avgConfidence, raw.durationSec);
      state.convResults[state.itemIdx] = { turnText: turn.text, speaker: turn.speaker, ...graded };

      if (state.itemIdx + 1 < conv.turns.length) {
        state.itemIdx++;
        renderConversationTurn();
      } else {
        advanceSection();
      }
    }
  }

  // ---------------- SECTION 2: AUDIO CLOZE [BEEP] FILL & REPEAT ----------------
  function renderClozeItem() {
    const list = state.form.clozeRepeat;
    const item = list[state.itemIdx];
    const retryKey = "cl_" + state.itemIdx;
    let played = false;
    let sess = null;
    let secs = 18;

    $("exam-stage").innerHTML = `
      <div class="btn-row space-between">
        <span class="eyebrow">Fill Missing Word &amp; Repeat • ${state.itemIdx + 1} / ${list.length}</span>
        <span class="timer-badge-lg" id="cl-timer">18s</span>
      </div>

      <div class="prompt-card" style="text-align:center;">
        <button class="btn btn-primary btn-lg" id="btn-cl-play">🔔 Play Sentence with Missing Word (1 Play)</button>
        <div id="cl-status" style="margin-top:14px; min-height:28px;"></div>
      </div>

      <div class="meter-wrap"><div class="meter-bar" id="cl-meter"></div></div>

      <div class="btn-row space-between">
        <button class="btn btn-secondary" id="btn-cl-retry" style="display:none;">🎙️ Retry Recording</button>
        <button class="btn btn-success btn-lg" id="btn-cl-submit" style="display:none;">Submit &amp; Next →</button>
      </div>
    `;

    $("btn-cl-play").addEventListener("click", () => {
      if (played) return;
      played = true;
      $("btn-cl-play").disabled = true;
      $("btn-cl-play").textContent = "🔊 Playing...";
      const a = new Audio(item.audio);
      state.activeAudio = a;
      a.onended = () => {
        $("btn-cl-play").textContent = "✔ Played";
        $("cl-status").innerHTML = `<span class="pill">Get ready to repeat with the missing word...</span>`;
        setTimeout(() => {
          if (state.sectionIdx === 1 && state.phase === "item" && state.itemIdx === list.indexOf(item)) {
            startClozeRec();
          }
        }, 900);
      };
      a.onerror = () => {
        played = false;
        $("btn-cl-play").disabled = false;
        $("btn-cl-play").textContent = "🔔 Play Sentence with Missing Word (1 Play)";
      };
      a.play().catch(() => {
        played = false;
        $("btn-cl-play").disabled = false;
      });
    });

    $("btn-cl-retry").addEventListener("click", () => startClozeRec());
    $("btn-cl-submit").addEventListener("click", () => submitCloze());

    async function startClozeRec() {
      $("btn-cl-retry").style.display = "none";
      $("btn-cl-submit").style.display = "inline-flex";
      $("cl-status").innerHTML = `<span class="rec-banner"><span class="rec-dot"></span> Recording — Repeat the full sentence now</span>`;

      secs = 18;
      $("cl-timer").textContent = "18s";
      sess = createVoiceSession({ targetText: item.fullText, meterBarId: "cl-meter" });
      state.voiceSession = sess;
      await sess.start();

      state.itemTimerId = setInterval(() => {
        secs--;
        $("cl-timer").textContent = `${Math.max(0, secs)}s`;
        if (secs <= 0) submitCloze();
      }, 1000);
    }

    async function submitCloze() {
      stopItemTimersAndAudio();
      if (!sess) return;
      const activeSess = sess;
      sess = null;
      $("btn-cl-submit").disabled = true;
      $("cl-status").innerHTML = `<span class="muted">Processing...</span>`;

      const raw = await activeSess.stopAndFlush();
      if (window.TpGrader.tokenize(raw.transcript).length === 0 && !state.retryUsed[retryKey]) {
        state.retryUsed[retryKey] = true;
        $("cl-status").innerHTML = `<div class="alert-box warn">No speech detected. Retry recording.</div>`;
        $("btn-cl-submit").disabled = false;
        $("btn-cl-submit").style.display = "none";
        $("btn-cl-retry").style.display = "inline-flex";
        return;
      }

      const graded = window.TpGrader.gradeClozeRepeat(item, raw.transcript, raw.avgConfidence, raw.durationSec);
      state.clozeResults[state.itemIdx] = { id: item.id, fullText: item.fullText, ...graded };

      if (state.itemIdx + 1 < list.length) {
        state.itemIdx++;
        renderClozeItem();
      } else {
        advanceSection();
      }
    }
  }

  // ---------------- SECTION 3: 2 OPEN SPEAKING TOPICS ----------------
  function renderOpenTopic() {
    const list = state.form.openSpeaking;
    const task = list[state.itemIdx];
    const retryKey = "op_" + state.itemIdx;
    let prepLeft = task.prepSeconds || 20;
    let speakLeft = task.speakSeconds || 65;
    let elapsed = 0;
    let sess = null;

    $("exam-stage").innerHTML = `
      <div class="btn-row space-between">
        <span class="eyebrow">Open Speaking • Topic ${state.itemIdx + 1} / ${list.length}</span>
        <span class="timer-badge-lg" id="op-timer">Prep: ${prepLeft}s</span>
      </div>

      <div class="prompt-card">
        <div style="font-size:1.08rem; font-weight:700; color:#fff; line-height:1.7;">${escapeHtml(task.prompt)}</div>
      </div>

      <div class="meter-wrap"><div class="meter-bar" id="op-meter"></div></div>
      <div id="op-status" style="min-height:32px; margin-bottom:12px;">
        <span class="pill">Preparation Time</span>
      </div>

      <div class="btn-row space-between">
        <button class="btn btn-primary btn-lg" id="btn-op-start">🎙️ Start Speaking</button>
        <button class="btn btn-success btn-lg" id="btn-op-finish" style="display:none;" disabled>Finish (min 15s)</button>
      </div>
    `;

    state.itemTimerId = setInterval(() => {
      prepLeft--;
      $("op-timer").textContent = `Prep: ${Math.max(0, prepLeft)}s`;
      if (prepLeft <= 0) beginSpeaking();
    }, 1000);

    $("btn-op-start").addEventListener("click", () => beginSpeaking());
    $("btn-op-finish").addEventListener("click", () => finishSpeaking());

    async function beginSpeaking() {
      stopItemTimersAndAudio();
      $("btn-op-start").style.display = "none";
      $("btn-op-finish").style.display = "inline-flex";
      $("btn-op-finish").disabled = true;
      elapsed = 0;
      speakLeft = task.speakSeconds || 65;
      $("op-timer").textContent = `Speak: ${speakLeft}s`;
      $("op-status").innerHTML = `<span class="rec-banner"><span class="rec-dot"></span> Recording...</span>`;

      sess = createVoiceSession({
        meterBarId: "op-meter",
        onLiveUpdate: (txt) => {
          const cnt = window.TpGrader.tokenize(txt).length;
          $("op-status").innerHTML = `<span class="rec-banner"><span class="rec-dot"></span> Recording • ${cnt} words</span>`;
        },
      });
      state.voiceSession = sess;
      await sess.start();

      state.itemTimerId = setInterval(() => {
        elapsed++;
        speakLeft--;
        $("op-timer").textContent = `Speak: ${Math.max(0, speakLeft)}s`;
        if (elapsed >= 15) {
          $("btn-op-finish").disabled = false;
          $("btn-op-finish").textContent = "Finish & Submit →";
        }
        if (speakLeft <= 0) finishSpeaking();
      }, 1000);
    }

    async function finishSpeaking() {
      stopItemTimersAndAudio();
      if (!sess) return;
      const activeSess = sess;
      sess = null;
      $("btn-op-finish").disabled = true;
      $("op-status").innerHTML = `<span class="muted">Scoring response...</span>`;

      const raw = await activeSess.stopAndFlush();
      if (window.TpGrader.tokenize(raw.transcript).length < 4 && !state.retryUsed[retryKey]) {
        state.retryUsed[retryKey] = true;
        $("op-status").innerHTML = `<div class="alert-box warn">No speech detected. Retry recording.</div>`;
        $("btn-op-finish").style.display = "none";
        $("btn-op-start").style.display = "inline-flex";
        $("btn-op-start").textContent = "🎙️ Retry Speaking";
        return;
      }

      const graded = window.TpGrader.gradeOpenSpeaking(task, raw.transcript, raw.avgConfidence, raw.durationSec, raw.voicedRatio);
      state.openResults[state.itemIdx] = { id: task.id, title: task.title, prompt: task.prompt, ...graded };

      if (state.itemIdx + 1 < list.length) {
        state.itemIdx++;
        renderOpenTopic();
      } else {
        advanceSection();
      }
    }
  }

  // ---------------- SECTION 4: TIMED EMAIL WRITING + LIVE 30+ WPM ----------------
  function renderEmailTask() {
    const task = state.form.emailTask;
    let timeLeft = task.durationSec || 240;
    let firstKeyMs = 0;
    let pasteAttempts = 0;

    $("exam-stage").innerHTML = `
      <div class="btn-row space-between">
        <span class="eyebrow">Email Writing &amp; Typing Speed • Target ${task.targetWpm}+ WPM</span>
        <span class="timer-badge-lg" id="em-timer">${formatMMSS(timeLeft)}</span>
      </div>

      <div class="prompt-card">
        <h3 style="margin-bottom:6px;">${escapeHtml(task.title)}</h3>
        <div style="font-size:1rem; color:#e2e8f0; line-height:1.68;">${escapeHtml(task.prompt)}</div>
      </div>

      <div class="wpm-strip">
        <div class="wpm-metric" id="wpm-box">Live Speed: <span id="em-wpm">0 WPM</span></div>
        <div class="wpm-metric">Words: <span id="em-words">0</span></div>
        <div class="muted">Target: ${task.targetWpm}+ WPM • Manual typing only</div>
      </div>

      <textarea id="em-input" class="email-area" placeholder="Type your email here..." spellcheck="false" autocomplete="off"></textarea>

      <div class="btn-row space-between" style="margin-top:14px;">
        <span class="muted" id="em-status">Typing timer starts on your first keystroke.</span>
        <button class="btn btn-success btn-lg" id="btn-em-submit">Submit Assessment →</button>
      </div>
    `;

    const ta = $("em-input");
    const blockPaste = (e) => {
      e.preventDefault();
      pasteAttempts++;
      showToast("Copy/paste is disabled during the typing assessment.");
    };
    ta.addEventListener("paste", blockPaste);
    ta.addEventListener("drop", blockPaste);

    function refreshLiveWpm() {
      const txt = ta.value.trim();
      const words = txt ? txt.split(/\s+/).filter(Boolean).length : 0;
      $("em-words").textContent = String(words);
      if (firstKeyMs > 0 && words > 0) {
        const mins = Math.max(0.12, (Date.now() - firstKeyMs) / 60000);
        const wpm = Math.round(words / mins);
        $("em-wpm").textContent = `${wpm} WPM`;
        $("wpm-box").classList.toggle("pass", wpm >= task.targetWpm);
      }
    }

    ta.addEventListener("input", () => {
      if (!firstKeyMs && ta.value.trim().length > 0) {
        firstKeyMs = Date.now();
        $("em-status").textContent = "Typing active...";
      }
      refreshLiveWpm();
    });

    state.itemTimerId = setInterval(() => {
      timeLeft--;
      $("em-timer").textContent = formatMMSS(timeLeft);
      refreshLiveWpm();
      if (timeLeft <= 0) submitEmail();
    }, 1000);

    $("btn-em-submit").addEventListener("click", () => {
      const words = ta.value.trim() ? ta.value.trim().split(/\s+/).filter(Boolean).length : 0;
      if (words < 20 && timeLeft > 10) {
        showToast("Please write a complete email before submitting.");
        return;
      }
      submitEmail();
    });

    function submitEmail() {
      stopItemTimersAndAudio();
      const activeSec = firstKeyMs ? Math.max(10, (Date.now() - firstKeyMs) / 1000) : 60;
      state.emailResult = window.TpGrader.gradeEmailAndTyping(task, ta.value, activeSec, pasteAttempts);
      advanceSection();
    }
  }

  // ---------------- FINAL SCORING ----------------
  function finalizeAndScoreAll() {
    stopItemTimersAndAudio();
    clearInterval(state.examTimerId);

    const convAvg = state.convResults.length
      ? state.convResults.reduce((s, r) => s + r.score, 0) / state.convResults.length
      : 0;
    const convPts = Math.round((convAvg / 100) * WEIGHTS.conversation * 10) / 10;

    const clAvg = state.clozeResults.length
      ? state.clozeResults.reduce((s, r) => s + r.score, 0) / state.clozeResults.length
      : 0;
    const clPts = Math.round((clAvg / 100) * WEIGHTS.clozeRepeat * 10) / 10;

    const opAvg = state.openResults.length
      ? state.openResults.reduce((s, r) => s + r.score, 0) / state.openResults.length
      : 0;
    const opPts = Math.round((opAvg / 100) * WEIGHTS.openSpeaking * 10) / 10;

    const emScore = state.emailResult ? state.emailResult.score : 0;
    const emPts = Math.round((emScore / 100) * WEIGHTS.emailTyping * 10) / 10;

    const total = Math.min(100, Math.round(convPts + clPts + opPts + emPts));

    let cefr, title, verdictClass, verdictText, summaryEn;
    if (total >= 88) {
      cefr = "C1"; title = "Advanced"; verdictClass = "verdict-pass"; verdictText = "PASS — C1";
      summaryEn = "Strong interactive fluency, audio recall, and email typing speed above B2 requirements.";
    } else if (total >= 75) {
      cefr = "B2"; title = "Upper-Intermediate"; verdictClass = "verdict-pass"; verdictText = "PASS — B2";
      summaryEn = "Meets standard B2 TP-style speaking and email writing requirements.";
    } else if (total >= 64) {
      cefr = "B1+"; title = "High Intermediate"; verdictClass = "verdict-mid"; verdictText = "BORDERLINE";
      summaryEn = "Close to B2 threshold. Review lower-scoring sections and WPM below.";
    } else if (total >= 50) {
      cefr = "B1"; title = "Intermediate"; verdictClass = "verdict-fail"; verdictText = "BELOW B2";
      summaryEn = "Below B2 pass threshold. Review detailed turn, cloze, and typing breakdown below.";
    } else {
      cefr = "A2"; title = "Elementary"; verdictClass = "verdict-fail"; verdictText = "FOUNDATION";
      summaryEn = "Below pass threshold. Check audio clarity and practice core communication tasks.";
    }

    const wpmLabel = state.emailResult ? `${state.emailResult.wpm} WPM` : "0 WPM";
    const sectionsSummary = [
      { name: "1. Live Conversation", pts: convPts, max: WEIGHTS.conversation, pct: Math.round(convAvg) },
      { name: "2. Fill Missing Word", pts: clPts, max: WEIGHTS.clozeRepeat, pct: Math.round(clAvg) },
      { name: "3. Open Speaking", pts: opPts, max: WEIGHTS.openSpeaking, pct: Math.round(opAvg) },
      { name: `4. Email (${wpmLabel})`, pts: emPts, max: WEIGHTS.emailTyping, pct: Math.round(emScore) },
    ];

    state.finalReport = { total, cefr, title, verdictClass, verdictText, summaryEn, sectionsSummary };

    const completed = safeGet("amir_tp_completed_forms_v1", []);
    if (!completed.includes(state.formKey)) {
      completed.push(state.formKey);
      safeSet("amir_tp_completed_forms_v1", completed);
    }

    renderResultsScreen();
    syncToWebhook();
  }

  function renderResultsScreen() {
    const r = state.finalReport;
    const dateStr = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    $("res-meta-line").textContent = `${state.candidate.name} • ${state.form.code} • ${dateStr}`;
    $("res-verdict-pill").textContent = r.verdictText;
    $("res-verdict-pill").className = "verdict-pill " + r.verdictClass;
    $("res-cefr").textContent = r.cefr;
    $("res-total").textContent = r.total;
    $("res-cefr-title").textContent = r.title;
    $("res-summary-en").textContent = r.summaryEn;

    $("res-section-bars").innerHTML = r.sectionsSummary.map((s) => `
      <div class="sec-bar-item">
        <div class="sec-bar-top">
          <span>${s.name}</span>
          <span style="color:var(--gold);">${s.pts} / ${s.max} (${s.pct}%)</span>
        </div>
        <div class="sec-bar-track"><div class="sec-bar-fill" style="width:${s.pct}%;"></div></div>
      </div>
    `).join("");

    const vip = isVipUnlocked();
    const freeSampleBox = $("diag-free-sample");
    const auditGate = $("diag-locked-gate");
    const auditWrap = $("diag-unlocked-wrap");
    const auditBadge = $("res-audit-badge");
    const printBtn = $("btn-print-report");

    if (!vip) {
      const missedClozeItems = state.clozeResults.filter((x) => !x.missingHit || x.score < 90);
      const convWithIssues = state.convResults.filter((c) => c.issues && c.issues.length > 0);
      const openWithIssues = state.openResults.filter((o) => o.issues && o.issues.length > 0);
      const emailIssuesList = state.emailResult && state.emailResult.issues ? state.emailResult.issues : [];
      const totalIssues =
        missedClozeItems.length +
        convWithIssues.reduce((a, c) => a + c.issues.length, 0) +
        openWithIssues.reduce((a, o) => a + o.issues.length, 0) +
        emailIssuesList.length;

      // Build 1 Free Sample Mistake Teaser ("Try Before You Unlock") — real error + exact fix!
      let sampleSec = "";
      let sampleBodyHtml = "";
      if (missedClozeItems.length > 0) {
        const sortedCloze = missedClozeItems.slice().sort((a, b) => {
          if (a.missingHit !== b.missingHit) return a.missingHit ? 1 : -1;
          return a.score - b.score;
        });
        const item = sortedCloze[0];
        const colored = (item.wordReport || []).map((w) => {
          const cls = (w.status === "matched" ? "w-ok" : w.status === "close" ? "w-close" : "w-miss") + (w.isBlank ? " w-blank" : "");
          return `<span class="${cls}">${escapeHtml(w.word)}</span>`;
        }).join(" ");
        sampleSec = `Missing-Word Cloze • ${item.score}%`;
        sampleBodyHtml = `
          <div class="sample-prompt">${colored || escapeHtml(item.fullText || "")}</div>
          <div class="sample-row-wrong"><b>❌ What You Said:</b> "${escapeHtml(item.rawTranscript || "(no clear speech captured)")}"</div>
          <div class="sample-row-right"><b>✅ Exact Missing Word:</b> <b>${escapeHtml(item.missingWord || "")}</b> — "${escapeHtml(item.fullText || "")}"</div>
        `;
      } else if (emailIssuesList.length > 0 && state.emailResult) {
        const em = state.emailResult;
        sampleSec = `Timed Email • ${em.wpm} WPM`;
        sampleBodyHtml = `
          <div class="sample-prompt">Email Writing &amp; Typing Speed Audit (${em.wordCount} words • Target ${em.targetWpm}+ WPM)</div>
          <div class="sample-row-wrong"><b>❌ Detected Mistake:</b> ${escapeHtml(emailIssuesList[0])}</div>
          <div class="sample-row-right"><b>✅ Exact Fix for TP HelloAI:</b> Hit 30+ WPM with 65–110 words, a clear apology, exact action step, zero typos, and "Best regards," closing.</div>
        `;
      } else if (convWithIssues.length > 0) {
        const c = convWithIssues[0];
        sampleSec = `Live Conversation • ${c.score}%`;
        sampleBodyHtml = `
          <div class="sample-prompt">${escapeHtml(c.speaker)}: "${escapeHtml(c.turnText)}"</div>
          <div class="sample-row-wrong"><b>❌ Your Reply &amp; Issue:</b> "${escapeHtml(c.transcript || "(none)")}" — ${escapeHtml(c.issues[0])}</div>
          <div class="sample-row-right"><b>✅ How to Fix It:</b> Acknowledge the customer naturally, address their exact issue, and confirm the clear next step.</div>
        `;
      } else if (openWithIssues.length > 0) {
        const o = openWithIssues[0];
        sampleSec = `Open Speaking • ${o.score}%`;
        sampleBodyHtml = `
          <div class="sample-prompt">${escapeHtml(o.title)} (${o.wordCount} words • ${o.wpm} WPM)</div>
          <div class="sample-row-wrong"><b>❌ Detected Issue:</b> ${escapeHtml(o.issues[0])}</div>
          <div class="sample-row-right"><b>✅ How to Fix It:</b> Speak for 60–90s smoothly with clear structure, steady pacing, and consistent tense.</div>
        `;
      }

      if (freeSampleBox) {
        if (totalIssues > 0 && sampleBodyHtml) {
          const badgeText = totalIssues > 1
            ? `🎁 FREE SAMPLE • 1 OF ${totalIssues} MISTAKES UNLOCKED`
            : "🎁 FREE SAMPLE • 1 MISTAKE UNLOCKED";
          const hookTitle = totalIssues > 1
            ? `⚠️ This is just <b>1 of ${totalIssues} mistakes</b> that lowered your score!`
            : `⚠️ That was <b>1 mistake</b> on Form A.`;
          freeSampleBox.innerHTML = `
            <div class="free-sample-top">
              <span class="free-sample-badge">${badgeText}</span>
              <span class="free-sample-sec">${escapeHtml(sampleSec)}</span>
            </div>
            <div class="free-sample-body">${sampleBodyHtml}</div>
            <div class="free-sample-hook">
              <div class="free-sample-hook-title">${hookTitle}</div>
              <div class="free-sample-hook-sub">
                <b>One payment of 99 EGP</b> unlocks 4 extra practice tests: Forms B &amp; C on Concentrix and Forms B &amp; C on TP HelloAI. You also get your full error breakdown.
              </div>
              <button type="button" class="btn btn-gold-cta btn-lg" id="btn-sample-unlock-cta" style="width:100%; white-space:normal;">
                🔓 Unlock Both Simulators for 99 EGP
              </button>
            </div>
          `;
          freeSampleBox.style.display = "block";
          const sBtn = $("btn-sample-unlock-cta");
          if (sBtn) sBtn.addEventListener("click", () => openVipModal("buy"));
        } else {
          freeSampleBox.style.display = "none";
          freeSampleBox.innerHTML = "";
        }
      }

      if ($("diag-lock-headline")) {
        if (totalIssues > 1) {
          const remainingErrs = totalIssues - 1;
          $("diag-lock-headline").textContent =
            `${remainingErrs} More Mistake${remainingErrs === 1 ? "" : "s"} & Your Full Error Audit Are Locked`;
        } else if (totalIssues === 1) {
          $("diag-lock-headline").textContent = "Unlock Your Full Conversation, Cloze & Email Audit + Forms B & C";
        } else {
          $("diag-lock-headline").textContent = "Unlock Your Full Conversation, Cloze & Email Error Audit";
        }
      }
      if (auditGate) auditGate.style.display = "block";
      if (auditWrap) auditWrap.style.display = "none";
      if (auditBadge) { auditBadge.textContent = totalIssues > 0 ? `🎁 1/${totalIssues} FREE • 🔒 VIP` : "🔒 VIP ONLY"; auditBadge.style.color = "#fde68a"; }
      if (printBtn) printBtn.textContent = "🔒 Save Full PDF (VIP)";
      $("diag-email").innerHTML = "";
      $("diag-conv").innerHTML = "";
      $("diag-cloze").innerHTML = "";
      $("diag-open").innerHTML = "";
    } else {
      if (freeSampleBox) { freeSampleBox.style.display = "none"; freeSampleBox.innerHTML = ""; }
      if (auditGate) auditGate.style.display = "none";
      if (auditWrap) auditWrap.style.display = "block";
      if (auditBadge) { auditBadge.textContent = "✓ VIP UNLOCKED"; auditBadge.style.color = "#6ee7b7"; }
      if (printBtn) printBtn.textContent = "🖨️ Print / Save PDF";

      // Section 4 Email Audit
      const em = state.emailResult;
      $("diag-email").innerHTML = em ? `
        <div class="audit-row">
          <div><b>Typing Speed:</b> <span style="color:${em.passedWpm ? "#6ee7b7" : "#fda4af"}; font-weight:800;">${em.wpm} WPM</span> (Target ${em.targetWpm}+ WPM) • ${em.wordCount} words • Score: <b>${em.score}%</b></div>
          <div class="heard-line">Speed ${em.breakdown.speed}% • Structure ${em.breakdown.structure}% • Content ${em.breakdown.content}% • Grammar ${em.breakdown.grammar}%</div>
          ${em.issues.length ? `<div style="color:#fde68a; margin-top:6px;">Notes: ${em.issues.map(escapeHtml).join(" | ")}</div>` : `<div style="color:#6ee7b7; margin-top:6px;">Clean structure, speed, and grammar.</div>`}
          <div class="heard-line" style="margin-top:8px; white-space:pre-wrap;">${escapeHtml(em.emailText)}</div>
        </div>
      ` : "";

      // Section 1 Conversation Audit
      $("diag-conv").innerHTML = state.convResults.map((c, idx) => `
        <div class="audit-row">
          <div style="display:flex; justify-content:space-between; gap:8px;">
            <span><b>Turn ${idx + 1} (${escapeHtml(c.speaker)}):</b> ${escapeHtml(c.turnText)}</span>
            <span style="color:var(--gold); font-weight:800; white-space:nowrap;">${c.score}%</span>
          </div>
          <div class="heard-line">Your reply: "${escapeHtml(c.transcript || "(none)")}"</div>
          ${c.issues.length ? `<div style="color:#fde68a; margin-top:4px;">Notes: ${c.issues.map(escapeHtml).join(" | ")}</div>` : ""}
        </div>
      `).join("");

      // Section 2 Cloze Repeat Audit
      $("diag-cloze").innerHTML = state.clozeResults.map((item, idx) => {
        const colored = item.wordReport.map((w) => {
          const cls = (w.status === "matched" ? "w-ok" : w.status === "close" ? "w-close" : "w-miss") + (w.isBlank ? " w-blank" : "");
          return `<span class="${cls}">${escapeHtml(w.word)}</span>`;
        }).join(" ");
        return `
          <div class="audit-row">
            <div style="display:flex; justify-content:space-between; gap:8px;">
              <span><b>#${idx + 1}.</b> ${colored}</span>
              <span style="color:var(--gold); font-weight:800; white-space:nowrap;">${item.score}%</span>
            </div>
            <div class="heard-line">Missing word: <b>${escapeHtml(item.missingWord)}</b> (${item.missingHit ? "Matched" : "Missed"}) • Captured: "${escapeHtml(item.rawTranscript || "(none)")}"</div>
          </div>
        `;
      }).join("");

      // Section 3 Open Speaking Audit
      $("diag-open").innerHTML = state.openResults.map((f) => `
        <div class="audit-row">
          <div><b>${escapeHtml(f.title)}</b> — <span style="color:var(--gold); font-weight:800;">${f.score}%</span> (${f.wordCount} words • ${f.wpm} WPM • ${f.durationSec}s)</div>
          <div class="heard-line">Flow ${f.breakdown.flow}% • Clarity ${f.breakdown.clarity}% • Organization ${f.breakdown.organization}% • Vocab ${f.breakdown.vocabulary}% • Grammar ${f.breakdown.grammar}%</div>
          ${f.issues.length ? `<div style="color:#fde68a; margin-top:4px;">Notes: ${f.issues.map(escapeHtml).join(" | ")}</div>` : ""}
          <div class="heard-line" style="margin-top:6px;"><i>Captured:</i> "${escapeHtml(f.transcript || "(none)")}"</div>
        </div>
      `).join("");
    }

    renderResultsUpsellCard();
    showScreen("screen-results");
  }

  function renderResultsUpsellCard() {
    const box = $("res-vip-upsell");
    const nextBtn = $("btn-try-next-form");
    if (!box) return;
    const vip = isVipUnlocked();
    const completed = safeGet("amir_tp_completed_forms_v1", []);
    const remainingCount = Math.max(0, 3 - completed.length);

    box.style.display = "block";
    if (!vip) {
      box.className = "vip-upsell-card";
      box.innerHTML = `
        <div class="eyebrow">VIP PACK • FULL ERROR AUDIT + 2 MORE EXAM VERSIONS</div>
        <h3>Unlock Both Simulators</h3>
        <p><b>One payment of 99 EGP</b> unlocks 4 extra practice tests: Forms B &amp; C on Concentrix and Forms B &amp; C on TP HelloAI. Your full report includes exact Missing-Word answers, 30+ WPM email grammar notes, conversation audit, PDF download.</p>
        <button type="button" class="btn btn-gold-cta btn-lg" id="btn-upsell-unlock" style="white-space:normal;">🔓 Unlock Both Simulators for 99 EGP</button>
      `;
      $("btn-upsell-unlock").addEventListener("click", () => openVipModal("buy"));
      if (nextBtn) nextBtn.textContent = "🔓 Unlock Both Simulators for 99 EGP";
    } else if (remainingCount > 0) {
      box.className = "vip-upsell-card vip-ready";
      box.innerHTML = `
        <div class="eyebrow">VIP ACCESS ACTIVE • ${remainingCount} UNSEEN FORM${remainingCount > 1 ? "S" : ""} REMAINING</div>
        <h3>Don't Stop at ${escapeHtml(state.form.code)} — You Never Know Which Version You'll Face</h3>
        <p>You still have <b>${remainingCount} unseen assessment version${remainingCount > 1 ? "s" : ""}</b> waiting in your VIP pack with brand-new conversations, beep sentences, speaking topics, and timed emails.</p>
        <button type="button" class="btn btn-success btn-lg" id="btn-upsell-next">🔁 Start Next Unseen Form Now →</button>
      `;
      $("btn-upsell-next").addEventListener("click", launchNextForm);
      if (nextBtn) nextBtn.textContent = `🔁 Start Next Unseen Form (${remainingCount} Left)`;
    } else {
      box.className = "vip-upsell-card vip-ready";
      box.innerHTML = `
        <div class="eyebrow">VIP COMPLETE • ALL 3 FORMS FINISHED</div>
        <h3>🏆 You Completed All 3 Assessment Variations (Form A, B &amp; C)!</h3>
        <p>You have practiced across every version in the simulator. Retake any form anytime to keep pushing your speaking score and 30+ WPM email speed.</p>
      `;
      if (nextBtn) nextBtn.textContent = "🔁 Retake Another Form";
    }
  }

  let selectedReceiptFile = null;

  function setVipModalTab(tab) {
    const isBuy = tab !== "code";
    $("tab-vip-buy").classList.toggle("active", isBuy);
    $("tab-vip-code").classList.toggle("active", !isBuy);
    $("panel-vip-buy").style.display = isBuy ? "block" : "none";
    $("panel-vip-code").style.display = isBuy ? "none" : "block";
    if (!isBuy && $("vip-modal-input")) $("vip-modal-input").focus();
  }

  function openVipModal(defaultTab) {
    const bg = $("vip-modal-bg");
    if (!bg) return;
    if ($("vip-modal-error")) $("vip-modal-error").style.display = "none";
    if ($("vip-buy-error")) $("vip-buy-error").style.display = "none";
    if ($("vip-modal-input")) $("vip-modal-input").value = "";
    if ($("vip-upload-step")) $("vip-upload-step").style.display = "block";
    if ($("vip-review-box")) $("vip-review-box").style.display = "none";
    const bn = $("vip-buyer-name");
    const bp = $("vip-buyer-phone");
    if (bn && !bn.value.trim()) bn.value = state.candidate.name || ($("cand-name") && $("cand-name").value.trim()) || "";
    if (bp && !bp.value.trim()) bp.value = state.candidate.phone || ($("cand-phone") && $("cand-phone").value.trim()) || "";
    setVipModalTab(defaultTab || "buy");
    bg.classList.add("open");
    bg.scrollTop = 0;
  }
  function closeVipModal() {
    const bg = $("vip-modal-bg");
    if (bg) bg.classList.remove("open");
  }
  function newSessionId(prefix) {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  }

  function syncStartLead() {
    if (!APPS_SCRIPT_URL || !state.candidate || !state.form) return;
    const payload = {
      eventType: "exam_started",
      sessionId: state.sessionId || newSessionId("tp"),
      name: state.candidate.name,
      email: state.candidate.email,
      phone: state.candidate.phone,
      goal: `TP Simulator — ${state.form.code} (${isVipUnlocked() ? "VIP" : "Free"})`,
      cefr: "Started (In Progress)",
      totalScore: "",
    };
    fetch(APPS_SCRIPT_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
    }).catch(() => {});
  }

  function launchNextForm() {
    const prev = state.formKey;
    pickRandomForm(prev);
    state.sessionId = newSessionId("tp");
    syncStartLead();
    $("assigned-form-label").textContent = state.form.label;
    $("hud-form").textContent = state.form.code;
    startNewExamSession();
  }

  async function syncToWebhook() {
    const el = $("res-sync-status");
    if (!APPS_SCRIPT_URL) {
      el.textContent = "Use Print / Save PDF to keep a copy of your score report.";
      return;
    }
    el.textContent = "Saving score report...";
    const s = state.finalReport.sectionsSummary;
    const weakest = s.slice().sort((a, b) => a.pct - b.pct)[0];
    const allIssues = [
      ...(state.emailResult ? state.emailResult.issues : []),
      ...state.openResults.flatMap((o) => o.issues || []),
    ];
    const payload = {
      eventType: "exam_completed",
      sessionId: state.sessionId || "",
      name: state.candidate.name,
      email: state.candidate.email,
      phone: state.candidate.phone,
      goal: `TP Simulator — ${state.form.code} (${isVipUnlocked() ? "VIP" : "Free"})`,
      cefr: state.finalReport.cefr,
      cefrTitle: `${state.finalReport.title} (${state.finalReport.verdictText})`,
      totalScore: state.finalReport.total,
      grammarScore: `Conv ${s[0].pct}%`,
      listeningScore: `Cloze ${s[1].pct}%`,
      vocabScore: `OpenSpeak ${s[2].pct}%`,
      writingScore: `Email ${s[3].pct}% (${state.emailResult ? state.emailResult.wpm : 0} WPM)`,
      weakestSkill: `${weakest.name} (${weakest.pct}%)`,
      focusWarnings: 0,
      pasteAttempts: state.emailResult ? (state.emailResult.pasteAttempts || 0) : 0,
      writingIssues: isVipUnlocked()
        ? allIssues
        : ["Unlock the All-Access VIP Pack (99 EGP) to view your exact Missing-Word answers, 30+ WPM email error notes, conversation audit, downloadable PDF, and Forms B & C."],
      roadmap: state.finalReport.summaryEn,
      w1Text: state.emailResult ? state.emailResult.emailText : "",
      w2Text: state.openResults.map((o) => o.transcript).join(" | "),
    };
    try {
      await fetch(APPS_SCRIPT_URL, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload),
      });
      el.textContent = state.candidate.email
        ? `Report saved and emailed to ${state.candidate.email}.`
        : "Report saved! Use Print / Save PDF to keep a copy.";
    } catch (_) {
      el.textContent = "Use Print / Save PDF to keep a copy of your score report.";
    }
  }

  $("btn-try-next-form").addEventListener("click", () => {
    if (!isVipUnlocked()) {
      openVipModal("buy");
      return;
    }
    launchNextForm();
  });

  $("btn-open-buy-vip").addEventListener("click", () => openVipModal("buy"));
  $("fl-pill-b").addEventListener("click", () => { if (!isVipUnlocked()) openVipModal("buy"); });
  $("fl-pill-c").addEventListener("click", () => { if (!isVipUnlocked()) openVipModal("buy"); });
  $("tab-vip-buy").addEventListener("click", () => setVipModalTab("buy"));
  $("tab-vip-code").addEventListener("click", () => setVipModalTab("code"));
  $("btn-vip-modal-x").addEventListener("click", closeVipModal);
  $("btn-vip-modal-close").addEventListener("click", closeVipModal);
  $("vip-modal-bg").addEventListener("click", (e) => { if (e.target === $("vip-modal-bg")) closeVipModal(); });

  $("btn-copy-transfer").addEventListener("click", () => {
    const num = "01158169323";
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(num).then(() => showToast("Transfer number 01158169323 copied!")).catch(() => showToast("Transfer number: 01158169323"));
    } else {
      showToast("Transfer number: 01158169323");
    }
  });

  $("vip-receipt-file").addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    const err = $("vip-buy-error");
    if (err) err.style.display = "none";
    if (!file) return;
    selectedReceiptFile = file;
    $("vip-file-label").textContent = `✅ Selected: ${file.name}`;
    const reader = new FileReader();
    reader.onload = () => {
      const prev = $("vip-receipt-preview");
      if (prev) { prev.src = reader.result; prev.style.display = "block"; }
    };
    reader.readAsDataURL(file);
  });

  $("btn-submit-receipt").addEventListener("click", async () => {
    const err = $("vip-buy-error");
    if (err) err.style.display = "none";
    const candName = (($("vip-buyer-name") && $("vip-buyer-name").value) || state.candidate.name || "").trim();
    const candPhone = (($("vip-buyer-phone") && $("vip-buyer-phone").value) || state.candidate.phone || "").trim();
    const candEmail = (state.candidate.email || ($("cand-email") && $("cand-email").value) || "").trim() || "whatsapp@vip";
    const cleanDigits = candPhone.replace(/\D/g, "");

    if (candName.length < 2) {
      if (err) { err.textContent = "Please enter your full name so we can verify your transfer."; err.style.display = "block"; }
      return;
    }
    if (cleanDigits.length < 10) {
      if (err) { err.textContent = "Please enter a valid WhatsApp number (e.g. 010xxxxxxxx) so we can send your VIP code."; err.style.display = "block"; }
      return;
    }

    const orderRef = "VIP-" + String(Date.now()).slice(-4);
    const receiptName = selectedReceiptFile ? selectedReceiptFile.name : "Sending via WhatsApp";
    const waMsg = encodeURIComponent(
      `Hello Amir! I transferred 99 EGP (50% OFF) for the VIP Assessment Pack.\nOrder ID: ${orderRef}\nName: ${candName}\nWhatsApp: ${candPhone}\nSimulator: TP HelloAI\n(Attaching payment screenshot now)`
    );
    $("btn-wa-fasttrack").href = `https://wa.me/201158169323?text=${waMsg}`;
    if ($("vip-order-ref")) $("vip-order-ref").textContent = `Order ${orderRef} • WhatsApp: ${candPhone}`;
    $("vip-upload-step").style.display = "none";
    $("vip-review-box").style.display = "block";
    showToast(`Order ${orderRef} registered! Tap WhatsApp to send your screenshot.`);

    try {
      await fetch(APPS_SCRIPT_URL, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          name: candName,
          email: candEmail,
          phone: candPhone,
          goal: `VIP PAYMENT PENDING — 99 EGP (TP • ${orderRef})`,
          cefr: "VIP",
          cefrTitle: "Pending Receipt Review",
          totalScore: 99,
          grammarScore: "99 EGP (Was 200)",
          listeningScore: "InstaPay / Cash 01158169323",
          vocabScore: receiptName,
          writingScore: "Awaiting Activation",
          weakestSkill: `Send VIP Code to ${candPhone}`,
          focusWarnings: 0,
          pasteAttempts: 0,
          writingIssues: [],
          roadmap: `VIP checkout submitted on TP Simulator (${orderRef})`,
          w1Text: "",
          w2Text: "",
        }),
      });
    } catch (_) {}
  });

  if ($("btn-review-enter-code")) {
    $("btn-review-enter-code").addEventListener("click", () => setVipModalTab("code"));
  }

  if ($("btn-unlock-audit-cta")) {
    $("btn-unlock-audit-cta").addEventListener("click", () => openVipModal("buy"));
  }

  $("btn-vip-modal-submit").addEventListener("click", () => {
    const inp = $("vip-modal-input");
    const err = $("vip-modal-error");
    const status = tryUnlockVipCode(inp ? inp.value : "");
    if (status === "ok") {
      closeVipModal();
      showToast("VIP Unlocked! Full error audit, correct answers, PDF & Forms B & C are now open!");
      if (state.finalReport) renderResultsScreen();
    } else if (err) {
      err.textContent = status === "expired"
        ? "This limited-time group code expired at 12:00 AM. Switch to 'Pay 99 EGP' to get permanent VIP access!"
        : "Invalid VIP Access Code. Please check your code or contact 01158169323.";
      err.style.display = "block";
    }
  });
  $("vip-modal-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); $("btn-vip-modal-submit").click(); }
  });

  $("btn-copy-whatsapp").addEventListener("click", () => {
    const r = state.finalReport;
    const lines = r.sectionsSummary.map((s) => `• ${s.name}: ${s.pct}%`).join("\n");
    const txt =
      `TP-Style Assessment Result — Amir Interview Podcast\n` +
      `Name: ${state.candidate.name}\n` +
      `Form: ${state.form.code}\n` +
      `Level: ${r.cefr} (${r.total}/100) — ${r.verdictText}\n\n` +
      `${lines}\n\n` +
      `Try the assessment: ${PUBLIC_SIMULATOR_URL}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(() => showToast("Result copied.")).catch(() => showToast("Ready to screenshot."));
    } else {
      showToast("Ready to screenshot.");
    }
  });

  $("btn-print-report").addEventListener("click", () => {
    if (!isVipUnlocked()) {
      showToast("Unlock VIP Access to download your full diagnostic PDF report!");
      openVipModal("buy");
      return;
    }
    window.print();
  });

  checkBrowserCompatibility();
  updateVipUi();
})();
