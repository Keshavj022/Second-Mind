/**
 * Purely-visual, local mood detection for the capture composer.
 * No network — a tiny keyword heuristic over the draft text picks one of the four
 * mockup moods (hopeful / heavy / restless / clear). This is chrome, not a claim:
 * the real mood_tag comes back from the backend on capture.
 */

export const MOODS = ["hopeful", "heavy", "restless", "clear"];

const LEXICON = {
  hopeful: [
    "hope",
    "hopeful",
    "excited",
    "grateful",
    "grateful",
    "better",
    "proud",
    "want to",
    "going to",
    "will",
    "start",
    "build",
    "love",
    "good",
    "forward",
    "soon",
    "can",
  ],
  heavy: [
    "heavy",
    "tired",
    "exhausted",
    "afraid",
    "fear",
    "scared",
    "failure",
    "fail",
    "alone",
    "lost",
    "guilt",
    "ashamed",
    "shame",
    "grief",
    "hurt",
    "sad",
    "can't",
    "cannot",
    "drowning",
    "stuck",
    "avoiding",
    "weight",
    "worse",
    "hard",
  ],
  restless: [
    "restless",
    "anxious",
    "anxiety",
    "tomorrow",
    "later",
    "should",
    "keep saying",
    "again",
    "still",
    "waiting",
    "wait",
    "procrastin",
    "scroll",
    "distract",
    "can't sleep",
    "racing",
    "overthink",
    "spiral",
  ],
  clear: [
    "clear",
    "calm",
    "decided",
    "know",
    "ready",
    "done",
    "finished",
    "realize",
    "realized",
    "understand",
    "certain",
    "sure",
    "plan",
    "simple",
    "enough",
  ],
};

/**
 * @param {string} text
 * @returns {"hopeful"|"heavy"|"restless"|"clear"|null}
 */
export function detectMood(text) {
  const t = (text || "").toLowerCase();
  if (!t.trim()) return null;
  let best = null;
  let bestScore = 0;
  for (const mood of MOODS) {
    let score = 0;
    for (const kw of LEXICON[mood]) {
      if (t.includes(kw)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = mood;
    }
  }
  // Fall back to "clear" once the user has written a real sentence but no signal landed.
  if (!best) return t.split(/\s+/).filter(Boolean).length >= 6 ? "clear" : null;
  return best;
}

export function wordCount(text) {
  const trimmed = (text || "").trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}
