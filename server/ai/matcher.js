// Keyword + fuzzy matcher shared by prompt knowledge selection and the mock
// provider. It is deliberately lightweight and offline: normalize, expand a
// small slang/synonym map, light stem, tolerate small typos, then score fields
// with IDF weights and a phrase bonus.

export const CONFIDENCE_THRESHOLD = 0.38;

// Comma-separated-style synonyms are not parsed here; the matcher accepts
// keywords as either a comma-separated string or an array.
const SYNONYM_GROUPS = [
  ['price', ['price', 'prices', 'pricing', 'cost', 'costs', 'fee', 'fees', 'charge', 'charges', 'rate', 'rates', 'how much', 'expensive', 'cheap']],
  ['hours', ['hours', 'hour', 'open', 'opens', 'opening', 'schedule', 'schedules', 'closing', 'close', 'closed']],
  ['located', ['located', 'location', 'locations', 'address', 'where', 'directions', 'direction', 'find', 'map']],
  ['deliver', ['deliver', 'delivers', 'delivery', 'deliveries', 'courier', 'couriers', 'drop off', 'dropoff', 'drop-off']],
  ['vegan', ['vegan', 'vegans', 'plant based', 'plant-based']],
  ['glutenfree', ['glutenfree', 'gluten-free', 'gluten free', 'gluten', 'celiac', 'coeliac', 'wheat-free', 'wheat free']],
  ['refund', ['refund', 'refunds', 'return', 'returns', 'exchange', 'exchanges', 'money back', 'reimburse']],
  ['human', ['human', 'humans', 'person', 'people', 'agent', 'agents', 'staff', 'representative', 'representatives', 'someone', 'employee', 'employees']],
  ['thanks', ['thanks', 'thank', 'thank you', 'thankyou', 'appreciate']],
  ['greeting', ['hi', 'hello', 'hey', 'greetings', 'howdy']],
];

const SLANG_PHRASES = [
  [/\bw\/o\b/g, 'without'],
  [/\bwi[-\s]?fi\b/g, 'wifi'],
  [/\bwanna\b/g, 'want to'],
  [/\bgonna\b/g, 'going to'],
  [/\bu\b/g, 'you'],
  [/\bur\b/g, 'your'],
  [/\bthx\b/g, 'thanks'],
  [/\bty\b/g, 'thanks'],
  [/\bpls\b|\bplz\b/g, 'please'],
  [/\bhrs\b/g, 'hours'],
];

function stripWordPunctuation(value = '') {
  return String(value)
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

// Synonym groups also cover multi-word phrases. Single-word phrases are mapped
// to a canonical token; multi-word entries are rewritten before tokenization.
const SYNONYM_PHRASES = [];
const SYNONYM_TOKEN_MAP = new Map();

function buildSynonymMaps() {
  for (const [canonical, entries] of SYNONYM_GROUPS) {
    const canonicalNormalized = stripWordPunctuation(canonical);
    const canonicalStem = stemWord(canonicalNormalized);
    SYNONYM_TOKEN_MAP.set(canonicalStem, canonicalStem);

    for (const entry of entries) {
      const normalized = stripWordPunctuation(entry);
      if (!normalized) continue;
      if (normalized.includes(' ')) {
        SYNONYM_PHRASES.push([normalized.split(/\s+/), canonicalNormalized]);
      } else {
        SYNONYM_TOKEN_MAP.set(stemWord(normalized), canonicalStem);
      }
    }
  }

  // Longest phrases first so "thank you" wins over "thank".
  SYNONYM_PHRASES.sort((a, b) => b[0].length - a[0].length);
}

/**
 * Lowercase, expand slang and multi-word synonyms, and strip punctuation.
 * Stemming is applied by tokenize()/stemWord().
 */
export function normalizeText(text = '') {
  let value = String(text ?? '').toLowerCase();
  for (const [pattern, replacement] of SLANG_PHRASES) {
    value = value.replace(pattern, replacement);
  }
  value = stripWordPunctuation(value);
  if (!value) return '';

  let tokens = value.split(/\s+/);
  for (const [phraseTokens, canonical] of SYNONYM_PHRASES) {
    if (phraseTokens.length === 1) {
      tokens = tokens.flatMap((token) => (token === phraseTokens[0] ? [canonical] : [token]));
      continue;
    }
    const out = [];
    for (let i = 0; i < tokens.length; ) {
      const end = i + phraseTokens.length;
      if (
        end <= tokens.length &&
        phraseTokens.every((phraseToken, idx) => tokens[i + idx] === phraseToken)
      ) {
        out.push(canonical);
        i = end;
      } else {
        out.push(tokens[i]);
        i += 1;
      }
    }
    tokens = out;
  }
  return tokens.join(' ');
}

export function stemWord(word = '') {
  let w = String(word).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  if (w.length <= 3) return w;

  if (w.length >= 5 && w.endsWith('ly')) {
    w = w.slice(0, -2);
  }
  if (w.length >= 5 && w.endsWith('ing')) {
    w = w.slice(0, -3);
  } else if (w.length >= 5 && w.endsWith('ed')) {
    w = w.slice(0, -2);
  } else if (w.length >= 5 && /(s|x|z|ch|sh)es$/.test(w)) {
    w = w.slice(0, -2);
  } else if (w.length >= 4 && w.endsWith('s') && !w.endsWith('ss')) {
    w = w.slice(0, -1);
  }

  // Normalize a trailing silent e so close/closing and bake/baking converge.
  if (w.length >= 4 && w.endsWith('e')) {
    w = w.slice(0, -1);
  }
  return w;
}

// Optimal string alignment distance: like Levenshtein, with an adjacent
// transposition counting as one edit (useful for common typos).
export function editDistance(a = '', b = '') {
  const s = String(a);
  const t = String(b);
  const rows = s.length + 1;
  const cols = t.length + 1;
  const dp = Array.from({ length: rows }, () => new Array(cols).fill(0));

  for (let i = 0; i < rows; i += 1) dp[i][0] = i;
  for (let j = 0; j < cols; j += 1) dp[0][j] = j;

  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && s[i - 1] === t[j - 2] && s[i - 2] === t[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
    }
  }
  return dp[s.length][t.length];
}

export function allowedTypoDistance(length) {
  if (length >= 9) return 2;
  if (length >= 5) return 1;
  return 0;
}

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'if', 'then', 'so', 'of', 'to', 'in',
  'on', 'at', 'for', 'with', 'by', 'from', 'as', 'is', 'are', 'was', 'were',
  'be', 'been', 'being', 'am', 'i', 'im', 'me', 'my', 'mine', 'we', 'us',
  'our', 'ours', 'you', 'your', 'yours', 'it', 'its', 'this', 'that', 'these',
  'those', 'there', 'here', 'they', 'them', 'their', 'he', 'she', 'his', 'her',
  'him', 'will', 'would', 'could', 'should', 'can', 'may', 'might', 'must',
  'shall', 'do', 'does', 'did', 'done', 'have', 'has', 'had', 'having', 'what',
  'which', 'who', 'whom', 'why', 'how', 'about', 'any', 'some', 'just', 'really',
  'very', 'please', 'hi', 'hello', 'hey', 'ok', 'okay', 'yes', 'no', 'not',
  'greeting',
]);

function isStopWord(token) {
  return STOP_WORDS.has(token);
}

/**
 * Normalize, stem, apply one-word synonyms, and optionally drop stop words.
 * Returns an array of canonical tokens.
 */
export function tokenize(text = '', { removeStopWords = true } = {}) {
  const normalized = normalizeText(text);
  if (!normalized) return [];

  return analyzeWithRaw(text, { removeStopWords }).map((pair) => pair.token);
}

function analyzeWithRaw(text = '', { removeStopWords = true } = {}) {
  const normalized = normalizeText(text);
  if (!normalized) return [];
  const seen = new Set();
  const pairs = [];
  for (const rawToken of normalized.split(/\s+/)) {
    if (!rawToken) continue;
    if (removeStopWords && isStopWord(rawToken)) continue;
    const stemmed = stemWord(rawToken);
    if (!stemmed) continue;
    const synonyms = [SYNONYM_TOKEN_MAP.get(stemmed), stemmed].filter(Boolean);
    for (const token of new Set(synonyms)) {
      if (removeStopWords && isStopWord(token)) continue;
      const key = `${rawToken}\u0000${token}`;
      if (seen.has(key)) continue;
      seen.add(key);
      pairs.push({ raw: rawToken, token });
    }
  }
  return pairs;
}

function parseKeywords(keywords) {
  if (Array.isArray(keywords)) return keywords.join(', ');
  return String(keywords || '');
}

const FIELD_WEIGHTS = {
  keywords: 4,
  question: 2,
  text: 1.5,
  answer: 1,
};

const FIELD_STRENGTH = {
  keywords: 1,
  question: 0.78,
  text: 0.62,
  answer: 0.5,
};

function prepareItem(item = {}) {
  const fields = {};
  const sequences = {};
  const addField = (name, raw) => {
    if (!raw) return;
    const pairs = analyzeWithRaw(raw);
    if (pairs.length === 0) return;
    const tokens = [];
    const byToken = new Map();
    for (const pair of pairs) {
      tokens.push(pair.token);
      byToken.set(pair.token, pair);
    }
    fields[name] = { tokenSet: new Set(tokens), byToken, tokens };
    sequences[name] = tokens;
  };

  addField('keywords', parseKeywords(item.keywords));
  if (item.question) addField('question', item.question);
  if (item.title && !item.question) addField('question', item.title);
  if (item.answer) addField('answer', item.answer);
  if (item.text) addField('text', item.text);
  return { fields, sequences };
}

function hasPhrase(sequence, phrase) {
  if (!sequence || sequence.length < phrase.length) return false;
  outer: for (let i = 0; i <= sequence.length - phrase.length; i += 1) {
    for (let j = 0; j < phrase.length; j += 1) {
      if (sequence[i + j] !== phrase[j]) continue outer;
    }
    return true;
  }
  return false;
}

/**
 * Rank items for a query. Each item may have `keywords`, `question`, `answer`,
 * or `text` fields. Returns top-k entries with score and a 0-1 confidence.
 */
export function matchItems(query, items = [], { limit = 10, confidenceThreshold } = {}) {
  const prepared = items.map((item, index) => ({ item, index, ...prepareItem(item) }));
  if (prepared.length === 0) return [];

  const queryPairs = analyzeWithRaw(query);
  if (queryPairs.length === 0) {
    return prepared.slice(0, limit).map((entry) => ({
      item: entry.item,
      index: entry.index,
      score: 0,
      confidence: 0,
      matched: [],
    }));
  }

  const queryTokens = [];
  const seenQueryTokens = new Set();
  for (const pair of queryPairs) {
    if (seenQueryTokens.has(pair.token)) continue;
    seenQueryTokens.add(pair.token);
    queryTokens.push(pair);
  }

  const docCount = prepared.length;
  const documentFrequency = new Map();
  for (const entry of prepared) {
    const terms = new Set();
    for (const field of Object.values(entry.fields)) {
      for (const token of field.tokenSet) terms.add(token);
    }
    for (const term of terms) {
      documentFrequency.set(term, (documentFrequency.get(term) || 0) + 1);
    }
  }

  const maxIdf = Math.log(1 + (docCount + 0.5) / 0.5);

  const idfFor = (token) => {
    const df = documentFrequency.get(token) || 0;
    if (df === 0) return maxIdf;
    return Math.log(1 + (docCount - df + 0.5) / (df + 0.5));
  };

  const queryIdfs = queryTokens.map((pair) => idfFor(pair.token));
  const totalIdf = queryIdfs.reduce((sum, value) => sum + value, 0) || 1;

  const queryTokenSequence = [];
  const queryTokenSequenceSeen = new Set();
  for (const pair of queryPairs) {
    if (queryTokenSequenceSeen.has(pair.token)) continue;
    queryTokenSequenceSeen.add(pair.token);
    queryTokenSequence.push(pair.token);
  }

  const phrases = [];
  for (let n = 2; n <= 3; n += 1) {
    for (let i = 0; i + n <= queryTokenSequence.length; i += 1) {
      phrases.push({ tokens: queryTokenSequence.slice(i, i + n), weight: n - 1 });
    }
  }

  const queryLengths = new Map(queryTokens.map((pair) => [pair.token, pair.raw.length]));

  const results = prepared.map((entry) => {
    let score = 0;
    let coveredIdf = 0;
    const matched = [];

    for (let qi = 0; qi < queryTokens.length; qi += 1) {
      const pair = queryTokens[qi];
      const idf = queryIdfs[qi];
      let best = null;

      for (const [fieldName, field] of Object.entries(entry.fields)) {
        const fieldStrength = FIELD_STRENGTH[fieldName];

        if (field.tokenSet.has(pair.token)) {
          const candidate = { fieldName, pair, penalty: 1, typo: false };
          if (!best || fieldStrength * candidate.penalty > FIELD_STRENGTH[best.fieldName] * best.penalty) {
            best = candidate;
          }
          continue;
        }

        const maxDistance = allowedTypoDistance(queryLengths.get(pair.token) || pair.raw.length);
        if (maxDistance === 0) continue;
        for (const docToken of field.tokenSet) {
          if (Math.abs(docToken.length - pair.token.length) > maxDistance) continue;
          const distance = editDistance(pair.token, docToken);
          if (distance === 0 || distance > maxDistance) continue;
          const penalty = distance === 1 ? 0.72 : 0.45;
          const effectiveStrength = fieldStrength * penalty;
          if (!best || effectiveStrength > FIELD_STRENGTH[best.fieldName] * best.penalty) {
            const docPair = field.byToken.get(docToken);
            best = {
              fieldName,
              pair,
              penalty,
              typo: true,
              docToken,
              matchedRaw: docPair?.raw || docToken,
            };
          }
        }
      }

      if (!best) continue;
      const fieldWeight = FIELD_WEIGHTS[best.fieldName];
      const fieldStrength = FIELD_STRENGTH[best.fieldName];
      score += idf * fieldWeight * best.penalty;
      coveredIdf += idf * fieldStrength * best.penalty;
      matched.push({
        token: pair.token,
        field: best.fieldName,
        typo: best.typo,
        ...(best.typo ? { matchedToken: best.docToken } : {}),
      });
    }

    let phraseScore = 0;
    let phraseConfidenceBonus = 0;
    for (const phrase of phrases) {
      let bestField = null;
      for (const [fieldName, sequence] of Object.entries(entry.sequences)) {
        if (hasPhrase(sequence, phrase.tokens)) {
          if (!bestField || FIELD_WEIGHTS[fieldName] > FIELD_WEIGHTS[bestField]) {
            bestField = fieldName;
          }
        }
      }
      if (bestField) {
        phraseScore += phrase.weight * FIELD_WEIGHTS[bestField] * 1.2;
        phraseConfidenceBonus = Math.min(0.15, phraseConfidenceBonus + 0.05 * phrase.weight);
        matched.push({ phrase: phrase.tokens.join(' '), field: bestField });
      }
    }

    score += phraseScore;
    const coverage = coveredIdf / totalIdf;
    const confidence = Math.max(0, Math.min(1, coverage + phraseConfidenceBonus));

    return {
      item: entry.item,
      index: entry.index,
      score,
      confidence,
      matched,
    };
  });

  results.sort(
    (a, b) =>
      b.score - a.score ||
      b.confidence - a.confidence ||
      a.index - b.index
  );

  const filtered =
    confidenceThreshold === undefined || confidenceThreshold === null
      ? results
      : results.filter((result) => result.confidence >= confidenceThreshold);

  return filtered.slice(0, limit);
}

buildSynonymMaps();
