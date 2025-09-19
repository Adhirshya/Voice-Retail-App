// src/utils/nlu.js
// Rule-based NLU for the internship project.
// Returns intent and structured fields.

const CATEGORY_KEYWORDS = [
  "breakfast",
  "bakery",
  "beverage",
  "beverages",
  "snacks",
  "dairy",
  "grocery",
  "fruits",
  "vegetables",
  "protein",
];

// number words maps (includes common mis-hearings 'to' and 'too')
const NUMBER_MAP = {
  zero: 0, one: 1, two: 2, to: 2, too: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19
};

const TENS_MAP = {
  twenty: 20, thirty: 30, forty: 40, fifty: 50,
  sixty: 60, seventy: 70, eighty: 80, ninety: 90
};

const MULTIPLIERS = {
  hundred: 100,
  thousand: 1000
};

// Convert sequences like "two hundred thirty five" -> 235
function wordsToNumber(text) {
  if (!text || typeof text !== "string") return null;
  const tokens = text.toLowerCase().trim().split(/\s+/);
  let total = 0;
  let current = 0;
  let sawNumber = false;

  for (const tok of tokens) {
    if (NUMBER_MAP[tok] != null) {
      current += NUMBER_MAP[tok];
      sawNumber = true;
    } else if (TENS_MAP[tok] != null) {
      current += TENS_MAP[tok];
      sawNumber = true;
    } else if (MULTIPLIERS[tok] != null) {
      // e.g., "two hundred" -> current (2) * 100
      current = (current || 1) * MULTIPLIERS[tok];
      // keep it in current (don't push to total yet for chained multipliers)
      sawNumber = true;
    } else if (/^\d+$/.test(tok)) {
      current += parseInt(tok, 10);
      sawNumber = true;
    } else {
      // non-number token breaks a continuous number phrase
      break;
    }
  }

  const result = total + current;
  return sawNumber && result > 0 ? result : null;
}

export function parseIntent(rawText) {
  if (!rawText || typeof rawText !== "string") return { intent: "none", raw: "" };
  const text = rawText.toLowerCase().trim();

  // -------------------- ADD TO CART (explicit verbs) --------------------
  // Examples: "order 2 packs of dosa batter", "buy three bread", "add 1 milk"
  const addRegex =
    /(?:order|buy|add|i want|please buy|please order)\s+(?:me\s+)?(?:(\d+|[a-z\s]+?)\s+)?(?:packs?\s+of\s+)?(.+)/;
  const addMatch = text.match(addRegex);
  if (addMatch) {
    let qtyRaw = addMatch[1];
    let qty = 1;
    if (qtyRaw) {
      if (/^\d+$/.test(qtyRaw)) qty = parseInt(qtyRaw, 10);
      else qty = wordsToNumber(qtyRaw) || 1;
    }
    let product = (addMatch[2] || "").trim();
    product = product.replace(/\b(to cart|please|now)\b/g, "").trim();

    return {
      intent: "add_to_cart",
      raw: rawText,
      product,
      quantity: qty,
    };
  }

  // -------------------- PRICE FILTER --------------------
  let priceMax = null;
  const priceDigits = text.match(/(?:under|below|less than)\s+(\d{1,6})/);
  if (priceDigits) {
    priceMax = parseInt(priceDigits[1], 10);
  } else {
    const priceWords = text.match(/(?:under|below|less than)\s+([a-z\s]+)/);
    if (priceWords) {
      priceMax = wordsToNumber(priceWords[1].trim());
    }
  }

  // -------------------- CATEGORY --------------------
  let category = null;
  for (const c of CATEGORY_KEYWORDS) {
    if (text.includes(c)) {
      category = c.replace(/s$/, "");
      break;
    }
  }

  // -------------------- SEARCH INTENT (explicit verbs) --------------------
  const searchVerbs = ["show", "find", "search", "list", "what"];
  if (searchVerbs.some((v) => text.startsWith(v) || text.includes(`${v} me`))) {
    const intentObj = { intent: "search", raw: rawText };
    if (category) intentObj.category = category;
    if (priceMax) intentObj.price = { max: priceMax };
    return intentObj;
  }

  // -------------------- FALLBACK: "<number> <product>" ONLY IF FIRST TOKEN IS A NUMBER --------------------
  // This is intentionally conservative so we don't trigger add_to_cart on short/partial inputs.
  const tokens = text.split(/\s+/).filter(Boolean);
  if (tokens.length >= 2) {
    const first = tokens[0];
    let maybeQty = null;
    if (/^\d+$/.test(first)) {
      maybeQty = parseInt(first, 10);
    } else {
      maybeQty = wordsToNumber(first);
    }
    if (maybeQty && maybeQty > 0) {
      const product = tokens.slice(1).join(" ").replace(/\b(to cart|please|now)\b/g, "").trim();
      return {
        intent: "add_to_cart",
        raw: rawText,
        product,
        quantity: maybeQty,
      };
    }
  }

  // -------------------- DEFAULT (query) --------------------
  return {
    intent: "query",
    raw: rawText,
    category,
    price: priceMax ? { max: priceMax } : undefined,
  };
}
