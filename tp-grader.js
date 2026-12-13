/* ============================================================================
   TELEPERFORMANCE-STYLE ASSESSMENT GRADING ENGINE (CLIENT-SIDE, $0 COST)
   - Section 1: Interactive Turn-by-Turn Conversation Grader
   - Section 2: Audio Cloze [BEEP] Fill & Repeat Grader (Synonym-Aware)
   - Section 3: Realistic B2 Open Speaking Grader (Connectors + Diversity + Traps)
   - Section 4: Timed Email Writing + Live Typing Speed (30+ WPM Target) Grader
   ============================================================================ */

(function (global) {
  "use strict";

  const CONTRACTIONS = {
    "i'm": "i am", "you're": "you are", "we're": "we are", "they're": "they are",
    "he's": "he is", "she's": "she is", "it's": "it is", "that's": "that is",
    "what's": "what is", "there's": "there is", "don't": "do not", "doesn't": "does not",
    "didn't": "did not", "can't": "cannot", "couldn't": "could not", "won't": "will not",
    "wouldn't": "would not", "shouldn't": "should not", "isn't": "is not", "aren't": "are not",
    "wasn't": "was not", "weren't": "were not", "haven't": "have not", "hasn't": "has not",
    "hadn't": "had not", "i'll": "i will", "you'll": "you will", "we'll": "we will",
    "they'll": "they will", "i've": "i have", "you've": "you have", "i'd": "i would",
    "let's": "let us", "cannot": "can not",
  };

  const NUMBER_MAP = {
    "24": "twenty four", "twenty-four": "twenty four", "30": "thirty", "45": "forty five",
    "150": "one hundred fifty", "9": "nine", "o'clock": "oclock", "e-mail": "email",
    "wi-fi": "wifi", "check-in": "check in", "checkout": "check out", "follow-up": "follow up",
  };

  const HOMOPHONE_GROUPS = [
    ["to", "too", "two"], ["for", "four"], ["there", "their", "theyre"], ["by", "buy", "bye"],
    ["hear", "here"], ["wait", "weight"], ["hour", "our"], ["no", "know"], ["new", "knew"],
    ["right", "write"], ["one", "won"], ["mail", "male"], ["week", "weak"], ["see", "sea"],
    ["aloud", "allowed"], ["would", "wood"], ["site", "sight"], ["piece", "peace"], ["your", "youre"],
  ];

  const HOMO_LOOKUP = {};
  HOMOPHONE_GROUPS.forEach((grp, idx) => {
    const canon = "H" + idx;
    grp.forEach((w) => { HOMO_LOOKUP[w] = canon; });
  });

  const STOP_WORDS = new Set([
    "i", "me", "my", "you", "your", "we", "our", "they", "their", "he", "him", "his",
    "she", "her", "it", "its", "the", "a", "an", "and", "or", "but", "if", "so", "to",
    "of", "in", "on", "at", "for", "with", "about", "is", "am", "are", "was", "were",
    "be", "been", "this", "that", "these", "those", "very", "just", "really", "will",
  ]);

  const GRAMMAR_TRAPS = [
    { rx: /\bi using\b/, msg: "Avoid 'I using' — say 'I use' or 'I am using'." },
    { rx: /\b(is|was|are)\s+(help|helps|helped|has|have|make|makes|work|works|want|wants|won|received)\b/, msg: "Avoid 'is/was + verb' (e.g., 'is helped', 'is has', 'was won')." },
    { rx: /\b(must|should|can|will)\s+to\s+[a-z]+\b/, msg: "Use a bare verb after modals ('must / should / can / will') without 'to'." },
    { rx: /\bto\s+(watching|improving|learning|working|helping|checking|fixing|making|taking|calling|returning)\b/, msg: "Use base verb after 'to' ('to watch / to return'), not '-ing'." },
    { rx: /\bdid\s+not\s+(went|had|felt|apologized|called|fixed|got|lost|forgot)\b/, msg: "Use base verb after 'didn't' ('didn't feel / didn't apologize')." },
    { rx: /\bi\s+am\s+(understand|see|agree|know|have)\b/, msg: "Say 'I understand / I see / I agree' directly without 'am'." },
    { rx: /\b(can|will|must|should)\s+(lost|went|came|took|saw|made)\b/, msg: "Use base verb after modals ('can lose', not 'can lost')." },
    { rx: /\b(felt|feel|was|am)\s+(exciting|interesting|boring)\b/, msg: "Use '-ed' for feelings ('I felt excited / interested'), not '-ing'." },
    { rx: /\b(more better|more easier|more faster|most best)\b/, msg: "Avoid double comparatives ('better', not 'more better')." },
    { rx: /\b(buyed|mans|peoples|childs|informations|advices)\b/, msg: "Check irregular plurals/past verbs ('bought', 'men', 'people', 'information')." },
    { rx: /\bthat\s+is\s+not\s+help\b/, msg: "Say 'that doesn't help' or 'that isn't helpful'." },
    { rx: /\bfocus\s+in\b/, msg: "Use 'focus ON' (not 'focus in')." },
    { rx: /\bin\s+hold\b/, msg: "Use 'ON hold' (not 'in hold')." },
    { rx: /\bcustomer\s+angry\b/, msg: "Place adjectives before nouns ('angry customer')." },
  ];

  function normalizeText(raw) {
    let s = String(raw || "").toLowerCase().replace(/[’‘`]/g, "'");
    Object.keys(NUMBER_MAP).forEach((k) => {
      const esc = k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      s = s.replace(new RegExp(`(^|\\s)${esc}(?=$|\\s|[.,?!;:])`, "g"), `$1${NUMBER_MAP[k]}`);
    });
    Object.keys(CONTRACTIONS).forEach((k) => {
      const esc = k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      s = s.replace(new RegExp(`\\b${esc}\\b`, "g"), CONTRACTIONS[k]);
    });
    return s.replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  }

  function tokenize(raw) {
    const n = normalizeText(raw);
    return n ? n.split(" ") : [];
  }

  function levenshtein(a, b) {
    if (a === b) return 0;
    const m = a.length, n = b.length;
    if (!m) return n;
    if (!n) return m;
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      }
    }
    return dp[m][n];
  }

  function simpleStem(w) {
    if (w.length <= 3) return w;
    if (w.endsWith("ies") && w.length > 4) return w.slice(0, -3) + "y";
    if (w.endsWith("es") && w.length > 4) return w.slice(0, -2);
    if (w.endsWith("s") && !w.endsWith("ss") && w.length > 3) return w.slice(0, -1);
    if (w.endsWith("ed") && w.length > 4) return w.slice(0, -2);
    if (w.endsWith("ing") && w.length > 5) return w.slice(0, -3);
    return w;
  }

  function wordMatchScore(targetWord, spokenWord) {
    if (!targetWord || !spokenWord) return 0;
    if (targetWord === spokenWord) return 1.0;
    if (HOMO_LOOKUP[targetWord] && HOMO_LOOKUP[targetWord] === HOMO_LOOKUP[spokenWord]) return 1.0;
    if (simpleStem(targetWord) === simpleStem(spokenWord) && Math.min(targetWord.length, spokenWord.length) >= 4) return 0.9;
    const dist = levenshtein(targetWord, spokenWord);
    const maxLen = Math.max(targetWord.length, spokenWord.length);
    if (maxLen >= 9 && dist <= 2) return 0.95;
    if (maxLen >= 5 && dist === 1) return 0.95;
    if (maxLen >= 4 && dist === 1) return 0.85;
    return 0;
  }

  // ---------------- SECTION 1: INTERACTIVE CONVERSATION TURN ----------------
  function gradeConversationTurn(turn, transcript, avgConfidence, durationSec) {
    const words = tokenize(transcript);
    const wordCount = words.length;
    const lowerText = " " + words.join(" ") + " ";

    if (wordCount < 3) {
      return { score: 0, wordCount, issues: ["No clear response captured."], transcript: transcript || "" };
    }

    // Conversational replies should be natural & complete (~14-38 words per turn)
    const lengthScore = Math.min(1, wordCount / 16);
    const kws = turn.keywords || [];
    const hits = kws.filter((k) => {
      const nk = normalizeText(k);
      return nk && (lowerText.includes(" " + nk + " ") || lowerText.includes(nk));
    });
    const relScore = kws.length ? Math.min(1, hits.length / 2.5) : 0.8;

    const conf = typeof avgConfidence === "number" && avgConfidence > 0 ? avgConfidence : 0.85;
    const clarityScore = Math.min(1, Math.max(0.45, conf / 0.88));

    const issues = [];
    let grammarScore = 0.95;
    GRAMMAR_TRAPS.forEach((tr) => {
      if (tr.rx.test(lowerText)) {
        issues.push(tr.msg);
        grammarScore -= 0.16;
      }
    });
    grammarScore = Math.max(0.4, grammarScore);

    let raw = (lengthScore * 0.30 + relScore * 0.35 + clarityScore * 0.15 + grammarScore * 0.20) * 100;
    if (wordCount < 7) raw = Math.min(raw, 55);
    if (hits.length === 0 && wordCount >= 5) {
      issues.push("Stay closely aligned to the caller's question.");
    }

    return {
      score: Math.max(0, Math.min(100, Math.round(raw))),
      wordCount,
      keywordsHit: hits,
      durationSec: Number((durationSec || 0).toFixed(1)),
      issues,
      transcript: transcript.trim(),
    };
  }

  // ---------------- SECTION 2: AUDIO CLOZE [BEEP] FILL & REPEAT ----------------
  function gradeClozeRepeat(item, transcript, avgConfidence, durationSec) {
    const spokenWords = tokenize(transcript);
    const frameTarget = tokenize(item.before + " " + item.after);
    const accepted = (item.accepted || [item.missing]).map((w) => normalizeText(w));

    if (spokenWords.length === 0) {
      return {
        score: 0,
        missingHit: false,
        missingWord: item.missing,
        framePct: 0,
        wordReport: tokenize(item.fullText).map((w) => ({ word: w, status: "missed", isBlank: w === normalizeText(item.missing) })),
        rawTranscript: "",
      };
    }

    // 1. Check if ANY accepted missing word was spoken accurately
    let missingHit = false;
    let matchedMissingIdx = -1;
    for (let j = 0; j < spokenWords.length; j++) {
      for (const acc of accepted) {
        if (wordMatchScore(acc, spokenWords[j]) >= 0.85) {
          missingHit = true;
          matchedMissingIdx = j;
          break;
        }
      }
      if (missingHit) break;
    }

    // 2. Align the frame words (before + after)
    const used = new Array(spokenWords.length).fill(false);
    if (matchedMissingIdx !== -1) used[matchedMissingIdx] = true;
    let frameMatchSum = 0;
    let frameMatchedCount = 0;

    const fullTokens = tokenize(item.before).map((w) => ({ w, blank: false }))
      .concat([{ w: normalizeText(item.missing), blank: true }])
      .concat(tokenize(item.after).map((w) => ({ w, blank: false })));

    const wordReport = [];
    for (const tok of fullTokens) {
      if (tok.blank) {
        wordReport.push({ word: item.missing, status: missingHit ? "matched" : "missed", isBlank: true });
        continue;
      }
      let best = 0, bestJ = -1;
      for (let j = 0; j < spokenWords.length; j++) {
        if (used[j]) continue;
        const sc = wordMatchScore(tok.w, spokenWords[j]);
        if (sc > best) { best = sc; bestJ = j; }
      }
      if (best >= 0.75 && bestJ !== -1) {
        used[bestJ] = true;
        frameMatchSum += best;
        frameMatchedCount++;
        wordReport.push({ word: tok.w, status: best >= 0.9 ? "matched" : "close", isBlank: false });
      } else {
        wordReport.push({ word: tok.w, status: "missed", isBlank: false });
      }
    }

    const frameRecall = frameTarget.length ? frameMatchSum / frameTarget.length : 0;
    const framePct = Math.round((frameMatchedCount / Math.max(1, frameTarget.length)) * 100);
    const conf = typeof avgConfidence === "number" && avgConfidence > 0 ? avgConfidence : 0.86;
    const clarity = Math.min(1, Math.max(0.45, conf / 0.88));

    // Weight: 45% missing word accuracy + 45% sentence repeat recall + 10% clarity
    let raw = ((missingHit ? 1 : 0) * 0.45 + frameRecall * 0.45 + clarity * 0.10) * 100;
    if (missingHit && frameRecall >= 0.90) raw = Math.max(raw, 96);
    if (!missingHit && frameRecall < 0.25) raw = frameRecall * 100;

    return {
      score: Math.max(0, Math.min(100, Math.round(raw))),
      missingHit,
      missingWord: item.missing,
      framePct,
      wordReport,
      rawTranscript: transcript.trim(),
      durationSec: Number((durationSec || 0).toFixed(1)),
    };
  }

  // ---------------- SECTION 3: OPEN SPEAKING TOPICS (REALISTIC B2 BAR) ----------------
  function gradeOpenSpeaking(task, transcript, avgConfidence, durationSec, voicedRatio) {
    const words = tokenize(transcript);
    const wordCount = words.length;
    const lowerText = " " + words.join(" ") + " ";

    if (wordCount < 10) {
      return {
        score: 0, wordCount, wpm: 0, durationSec: Math.round(durationSec || 0),
        breakdown: { flow: 0, clarity: 0, organization: 0, vocabulary: 0, grammar: 0 },
        issues: ["Response was too short or unclear (target 95-125 words / ~60s)."],
        transcript: transcript || "",
      };
    }

    const effDuration = Math.max(12, durationSec || 35);
    const wpm = Math.round((wordCount / effDuration) * 60);

    const lengthScore = Math.min(1, wordCount / 105);
    let paceScore = 1.0;
    if (wpm < 75) paceScore = 0.60;
    else if (wpm < 95) paceScore = 0.80;
    else if (wpm > 185) paceScore = 0.85;
    const voiceBonus = (typeof voicedRatio === "number" && voicedRatio > 0) ? Math.min(1, voicedRatio / 0.55) : 0.85;
    const flow = Math.round((lengthScore * 0.58 + paceScore * 0.27 + voiceBonus * 0.15) * 100);

    const conf = typeof avgConfidence === "number" && avgConfidence > 0 ? avgConfidence : 0.82;
    const clarity = Math.round(Math.min(1, Math.max(0.35, conf / 0.91)) * 100);

    const kws = task.keywords || [];
    const kwHits = kws.filter((k) => {
      const nk = normalizeText(k);
      return nk && (lowerText.includes(" " + nk + " ") || lowerText.includes(nk));
    });
    const connectors = lowerText.match(/\b(however|although|even though|on the other hand|whereas|for example|for instance|because|therefore|first|second|after that|finally|in addition|moreover|personally|overall|despite|while|instead)\b/g) || [];
    const uniqueConn = new Set(connectors).size;
    const hasReason = /(because|for example|for instance|when i|one time|last year|last month|in my experience|reason)/.test(lowerText) ? 1 : 0.45;
    const organization = Math.round((Math.min(1, kwHits.length / 4.5) * 0.35 + Math.min(1, uniqueConn / 4) * 0.40 + hasReason * 0.25) * 100);

    const contentWords = words.filter((w) => w.length >= 4 && !STOP_WORDS.has(w));
    const uniqueContent = new Set(contentWords);
    const divRatio = contentWords.length ? uniqueContent.size / contentWords.length : 0;
    const vocabulary = Math.round((Math.min(1, uniqueContent.size / 38) * 0.65 + Math.min(1, divRatio / 0.68) * 0.35) * 100);

    const issues = [];
    if (uniqueConn < 3) issues.push("Use more B2 connectors (however, although, for example, on the other hand, finally).");
    if (wordCount < 70) issues.push(`Speak longer (${wordCount} words captured — target 95-125 words).`);
    if (divRatio < 0.55 && contentWords.length >= 20) issues.push("Vary your vocabulary instead of repeating the same words.");

    let grammarScore = wordCount >= 65 ? 92 : Math.round((wordCount / 65) * 82);
    GRAMMAR_TRAPS.forEach((tr) => {
      if (tr.rx.test(lowerText)) {
        issues.push(tr.msg);
        grammarScore -= 13;
      }
    });
    const grammar = Math.max(30, Math.min(96, grammarScore));

    const weighted = Math.round(flow * 0.25 + clarity * 0.18 + organization * 0.22 + vocabulary * 0.17 + grammar * 0.18);
    return {
      score: Math.max(0, Math.min(100, weighted)),
      wordCount, wpm, durationSec: Math.round(effDuration),
      breakdown: { flow, clarity, organization, vocabulary, grammar },
      issues,
      transcript: transcript.trim(),
    };
  }

  // ---------------- SECTION 4: TIMED EMAIL WRITING + TYPING SPEED (30+ WPM) ----------------
  function gradeEmailAndTyping(task, rawEmail, activeTypingSec, pasteAttempts) {
    const trimmed = String(rawEmail || "").trim();
    const rawWords = trimmed ? trimmed.split(/\s+/).filter(Boolean) : [];
    const wordCount = rawWords.length;
    const tokens = tokenize(trimmed);
    const lowerText = " " + tokens.join(" ") + " ";

    if (wordCount < 12) {
      return {
        score: 0, wordCount, wpm: 0, passedWpm: false,
        breakdown: { speed: 0, structure: 0, content: 0, grammar: 0 },
        issues: ["Email response is too short (minimum 55-120 words)."],
        emailText: trimmed,
      };
    }

    // Active typing minutes (counted from first keystroke so reading prompt doesn't penalize speed!)
    const mins = Math.max(0.25, (activeTypingSec || 60) / 60);
    const rawWpm = Math.round(wordCount / mins);
    // Guard against tiny 15-word bursts giving fake 100 WPM
    const effectiveWpm = wordCount >= 40 ? rawWpm : Math.round(rawWpm * (wordCount / 40));
    const targetWpm = task.targetWpm || 30;
    const passedWpm = effectiveWpm >= targetWpm;

    let speedScore = 0;
    if (effectiveWpm >= 35) speedScore = 100;
    else if (effectiveWpm >= 30) speedScore = 90 + Math.round(((effectiveWpm - 30) / 5) * 10);
    else if (effectiveWpm >= 25) speedScore = 75 + Math.round(((effectiveWpm - 25) / 5) * 14);
    else if (effectiveWpm >= 20) speedScore = 58 + Math.round(((effectiveWpm - 20) / 5) * 16);
    else speedScore = Math.max(15, Math.round((effectiveWpm / 20) * 55));

    // Structure: Greeting + Adequate Body + Polite Closing
    const hasGreeting = /^\s*(dear|hello|hi|good morning|good afternoon|good evening)\b/i.test(trimmed);
    const hasClosing = /(best regards|kind regards|sincerely|warm regards|regards|thank you|thanks|best wishes|respectfully)/i.test(trimmed);
    const lengthOk = wordCount >= 55;
    const structure = Math.round((((hasGreeting ? 1 : 0) + (hasClosing ? 1 : 0) + (lengthOk ? 1 : wordCount / 55)) / 3) * 100);

    // Content coverage
    const kws = task.keywords || [];
    const kwHits = kws.filter((k) => {
      const nk = normalizeText(k);
      return nk && (lowerText.includes(" " + nk + " ") || lowerText.includes(nk));
    });
    const content = Math.round(Math.min(1, kwHits.length / Math.min(7, kws.length)) * 100);

    // Grammar & Mechanics
    const issues = [];
    let grammar = 95;
    if (!passedWpm) issues.push(`Typing speed was ${effectiveWpm} WPM (TP target is ${targetWpm}+ WPM).`);
    if (!hasGreeting) issues.push("Include a clear email greeting (e.g., 'Dear Sarah,').");
    if (!hasClosing) issues.push("Include a professional sign-off (e.g., 'Best regards,').");
    if (!lengthOk) issues.push(`Write a more complete email (${wordCount} words — target 60-120 words).`);

    if (/\bi\b/.test(trimmed)) {
      issues.push("Always capitalize the pronoun 'I'.");
      grammar -= 8;
    }
    const sentences = trimmed.split(/[.!?]+/).filter((s) => s.trim().length > 3);
    if (wordCount >= 45 && sentences.length < 3) {
      issues.push("Break long run-on text into clear punctuated sentences.");
      grammar -= 10;
    }
    GRAMMAR_TRAPS.forEach((tr) => {
      if (tr.rx.test(lowerText)) {
        issues.push(tr.msg);
        grammar -= 12;
      }
    });
    if (pasteAttempts > 0) {
      issues.push(`Blocked ${pasteAttempts} paste attempt(s) — typing must be manual.`);
      grammar -= 10;
    }
    grammar = Math.max(30, Math.min(100, grammar));

    const total = Math.round(speedScore * 0.35 + structure * 0.25 + content * 0.20 + grammar * 0.20);
    return {
      score: Math.max(0, Math.min(100, total)),
      wordCount,
      wpm: effectiveWpm,
      targetWpm,
      passedWpm,
      breakdown: { speed: speedScore, structure, content, grammar },
      pasteAttempts: pasteAttempts || 0,
      issues,
      emailText: trimmed,
    };
  }

  global.TpGrader = {
    normalizeText,
    tokenize,
    gradeConversationTurn,
    gradeClozeRepeat,
    gradeOpenSpeaking,
    gradeEmailAndTyping,
  };
})(window);
