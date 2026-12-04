// words.js — LETTERSTORM word list + letter values.
//
// One job: know what counts as a word, and what each letter is worth.
// Curated by hand: common English words only, 3-8 letters (the tray holds at
// most 8, and a banked word needs at least 3). No proper nouns, no plurals-only
// oddities, no offensive words. Everything is lowercase in the list; lookups
// are case-insensitive via isValidWord().
// Design doc: DESIGN.md (section 6 scoring, section 7 balance).

// Letter values by rarity, 1-10 (Scrabble-flavoured, simplified so the player
// can learn them at a glance). Values are printed on each tile.
//   1: E A I O N R T L S U   (the workhorses)
//   2: D G
//   3: B C M P
//   4: F H V W Y
//   5: K
//   8: J X
//  10: Q Z
export const LETTER_VALUES = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8,
  K: 5, L: 1, M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1,
  U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10,
};

// The word list, grouped by length so a human can eyeball it (and so the
// spawn logic in storm.js can weight by length if it wants to).
export const WORDS = [

  // ---- 3 letters (262 words) ----
  "act", "add", "age", "ago", "air", "all", "and", "ant", "any", "ape",
  "app", "arc", "arm", "art", "ash", "ask", "ate", "bad", "bag", "bar",
  "bat", "bay", "bed", "bee", "beg", "bet", "bid", "big", "bit", "bow",
  "box", "boy", "bus", "but", "buy", "cab", "can", "cap", "car", "cat",
  "cow", "cry", "cup", "cut", "dad", "day", "den", "did", "die", "dig",
  "dim", "dip", "dog", "dot", "dry", "due", "ear", "eat", "egg", "ego",
  "end", "era", "eye", "fan", "far", "fat", "fee", "few", "fit", "fix",
  "fly", "fog", "for", "fun", "fur", "gap", "gas", "gay", "gem", "get",
  "gig", "god", "got", "gum", "gun", "gut", "guy", "gym", "ham", "has",
  "hat", "hay", "her", "him", "hip", "his", "hit", "hog", "hot", "how",
  "hub", "hug", "hut", "ice", "ill", "ink", "inn", "ion", "its", "jam",
  "jar", "jaw", "jet", "job", "joy", "jug", "key", "kid", "kin", "kit",
  "lab", "lad", "lag", "lap", "law", "lay", "leg", "let", "lid", "lie",
  "lip", "log", "lot", "low", "mad", "man", "map", "mat", "may", "men",
  "met", "mix", "mom", "mud", "mug", "nap", "net", "new", "nod", "nor",
  "not", "now", "nut", "oak", "odd", "off", "oil", "old", "one", "opt",
  "orb", "our", "out", "owe", "owl", "own", "pad", "pal", "pan", "pat",
  "pay", "pen", "per", "pet", "pie", "pig", "pin", "pit", "pop", "pot",
  "pro", "put", "ran", "rat", "raw", "ray", "red", "rib", "rid", "rig",
  "rip", "rob", "rod", "rot", "row", "rub", "rug", "run", "sad", "sat",
  "saw", "say", "sea", "see", "set", "sew", "she", "shy", "sin", "sip",
  "sir", "sit", "six", "ski", "sky", "sob", "son", "soy", "spa", "spy",
  "sun", "tab", "tag", "tan", "tap", "tax", "tea", "ten", "the", "tie",
  "tin", "tip", "toe", "ton", "too", "top", "toy", "try", "tub", "two",
  "use", "van", "vat", "vet", "via", "vow", "war", "was", "wax", "way",
  "web", "wet", "who", "why", "win", "wit", "won", "yes", "yet", "you",
  "zip", "zoo",
  // ---- 4 letters (221 words) ----
  "able", "also", "atom", "baby", "band", "bark", "bath", "bear", "been", "belt",
  "best", "bird", "bite", "blue", "boil", "bone", "boot", "boss", "buff", "bull",
  "bury", "buzz", "calm", "card", "case", "cave", "chef", "cite", "claw", "clue",
  "code", "cold", "cook", "copy", "corn", "crew", "curl", "dark", "data", "days",
  "dear", "deep", "desk", "diet", "dive", "doll", "dose", "draw", "drum", "dull",
  "each", "east", "edge", "emit", "evil", "face", "fair", "fast", "feed", "fell",
  "fill", "fine", "fire", "fish", "flag", "flew", "folk", "fool", "fork", "foul",
  "frog", "full", "game", "gate", "gift", "give", "glue", "goes", "gone", "grab",
  "grey", "grow", "half", "hang", "hate", "haze", "hear", "held", "here", "hide",
  "hint", "hole", "honk", "hope", "host", "hurt", "idea", "into", "jail", "jazz",
  "jump", "keen", "kick", "king", "kite", "knit", "lace", "laid", "land", "late",
  "leaf", "leap", "lens", "liar", "lift", "lime", "lion", "load", "lone", "loom",
  "lose", "lots", "luck", "made", "male", "many", "mask", "math", "meat", "memo",
  "mere", "mile", "mind", "miss", "mold", "moon", "more", "move", "myth", "neat",
  "nest", "nice", "noon", "once", "open", "pace", "pair", "part", "path", "pick",
  "pint", "plan", "play", "plus", "poll", "poor", "post", "pull", "push", "rain",
  "rank", "read", "rest", "ride", "risk", "rock", "roof", "rope", "rule", "sale",
  "sand", "seal", "seek", "send", "shoe", "show", "sigh", "sing", "size", "slip",
  "soap", "soil", "some", "sort", "spin", "star", "stem", "stop", "sure", "take",
  "tall", "team", "tend", "test", "that", "they", "thus", "time", "tone", "town",
  "tree", "tube", "twin", "unit", "used", "view", "wait", "wall", "warn", "weak",
  "well", "when", "wild", "wind", "wing", "wise", "wolf", "word", "work", "year",
  // ---- 5 letters (181 words) ----
  "about", "actor", "adult", "agree", "alert", "alone", "altar", "amend", "angel", "ankle",
  "apply", "arise", "aside", "audio", "awake", "bacon", "bakes", "barns", "batch", "beans",
  "beeps", "begun", "bends", "bills", "bison", "blame", "blend", "bliss", "blood", "blues",
  "boats", "bonus", "boots", "boxed", "brand", "break", "bring", "broom", "build", "burns",
  "cabin", "camel", "candy", "cargo", "cause", "cents", "champ", "chase", "cheer", "child",
  "civil", "clear", "climb", "cloth", "color", "combo", "condo", "count", "craft", "cream", "cross",
  "cruel", "cycle", "daisy", "depth", "disco", "draft", "dress", "drink", "eagle", "elbow",
  "email", "enter", "essay", "exist", "fancy", "fetch", "field", "flame", "float", "flood",
  "force", "frame", "fruit", "given", "glide", "goose", "grand", "grasp", "green", "group",
  "guide", "happy", "heart", "hello", "hobby", "house", "ideal", "inner", "jewel", "knife", "labor",
  "layer", "legal", "level", "light", "logic", "magic", "match", "metal", "model", "motor",
  "movie", "night", "noble", "nurse", "often", "other", "owner", "paper", "peach", "piano",
  "place", "plate", "power", "prime", "proof", "pupil", "queen", "quiz", "quote", "rapid", "refer",
  "river", "route", "scale", "score", "scrap", "shade", "shape", "sheet", "shift", "shoot",
  "sight", "skirt", "slope", "smile", "solid", "sound", "speak", "spill", "spoon", "stage",
  "state", "steel", "stick", "stone", "storm", "stove", "style", "sweep", "taste", "their",
  "these", "third", "thumb", "toast", "total", "tower", "trail", "trend", "troop", "trust",
  "under", "upper", "vague", "virus", "waste", "whale", "which", "whose", "worth", "wrong",
  // ---- 6 letters (90 words) ----
  "asleep", "bitten", "bought", "bridge", "buckle", "burden", "canvas", "cattle", "cheese", "church",
  "colony", "copper", "couple", "credit", "danger", "defeat", "denial", "derive", "detect", "dinner",
  "dollar", "editor", "empire", "engage", "escape", "excite", "export", "family", "fierce", "flavor",
  "forest", "freeze", "gather", "glance", "growth", "hazard", "honest", "import", "infant", "insect",
  "invent", "itself", "launch", "legend", "liquid", "lonely", "matter", "merely", "modern", "motion",
  "myself", "nature", "notion", "obtain", "orange", "parade", "period", "planet", "police", "powder",
  "prince", "proper", "reason", "record", "region", "remind", "report", "result", "review", "school",
  "second", "series", "signal", "single", "social", "spirit", "steady", "stress", "strong", "sudden",
  "switch", "talent", "theory", "throat", "toward", "unable", "vessel", "volume", "window", "within",
  // ---- 7 letters (45 words) ----
  "brother", "chicken", "compare", "conduct", "contact", "control", "current", "deliver", "diagram", "discuss",
  "elegant", "examine", "expense", "extreme", "fiction", "further", "gesture", "holiday", "impress", "insight",
  "involve", "kingdom", "library", "mention", "natural", "observe", "outside", "perfect", "popular", "present",
  "proceed", "program", "provide", "receive", "release", "respect", "serious", "special", "stretch", "support",
  "thought", "trouble", "venture", "virtual", "welcome",
  // ---- 8 letters (30 words) ----
  "complain", "computer", "consider", "discover", "distinct", "document", "exchange", "festival", "gorgeous", "incident",
  "indicate", "internal", "language", "multiple", "numerous", "official", "ordinary", "pleasant", "politics", "positive",
  "probably", "property", "register", "remember", "resource", "struggle", "surround", "thorough", "tomorrow", "ultimate",
];

// Fast membership test for banking. Built once at import time.
export const WORD_SET = new Set(WORDS);

// A banked word is valid when it is at least 3 letters long and in the list.
// Case-insensitive; anything else (empty, 1-2 letters, unknown word) is false.
export function isValidWord(w) {
  if (typeof w !== "string") return false;
  const word = w.trim().toLowerCase();
  return word.length >= 3 && WORD_SET.has(word);
}
