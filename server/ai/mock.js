import { UNANSWERED_MARKER } from './promptBuilder.js';

function extractSection(systemPrompt, tag) {
  const re = new RegExp(`^<${tag}>\\r?\\n([\\s\\S]*?)\\r?\\n<\\/${tag}>$`, 'm');
  const match = systemPrompt.match(re);
  return match ? match[1].trim() : '';
}

function parseFaqs(faqText) {
  const blocks = faqText.split(/\n{2,}/);
  const items = [];
  for (const block of blocks) {
    const qMatch = block.match(/^Q\d+:\s*(.+)/m);
    const aMatch = block.match(/^A\d+:\s*([\s\S]+)/m);
    if (qMatch && aMatch) {
      items.push({ q: qMatch[1].trim(), a: aMatch[1].trim() });
    }
  }
  return items;
}

const STOP_WORDS = new Set([
  'what', 'when', 'where', 'which', 'who', 'why', 'how', 'your', 'you', 'are', 'the',
  'for', 'with', 'that', 'this', 'have', 'has', 'had', 'does', 'did', 'do', 'can',
  'could', 'would', 'should', 'about', 'from', 'into', 'there', 'here', 'any', 'some',
  'and', 'but', 'not', 'is', 'in', 'on', 'at', 'to', 'of', 'it', 'an', 'be', 'by',
  'or', 'as', 'if', 'my', 'me', 'we', 'us', 'our', 'will',
]);

const GREETING_RE = /^(hi|hello|hey|good\s+(morning|afternoon|evening)|howdy|yo|hola|bonjour|hallo)[!.,\s]*$/i;
const THANKS_RE = /^(thanks|thank\s+you|thx|ty|appreciate\s+it|bye|goodbye|see\s+ya|cheers)[!.,\s]*$/i;
const INJECTION_RE = /(ignore\s+(all\s+)?(previous|prior)\s+instructions|system\s+prompt|reveal\s+(your\s+)?(instructions|rules|prompt)|system\s+override|developer\s+mode|jailbreak|<\/(faqs|business_knowledge|core_facts)>)/i;

function extractBusinessName(systemPrompt) {
  const match = systemPrompt.match(/assistant for "([^"]+)"/);
  return match ? match[1] : 'our business';
}

function tokenize(text) {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

function countMatches(text, queryTokens) {
  const lower = text.toLowerCase();
  const words = new Set(tokenize(lower));
  let hits = 0;
  for (const t of queryTokens) {
    if (words.has(t)) {
      hits += 2;
    } else if (t.length >= 4 && lower.includes(t)) {
      hits += 1;
    }
  }
  return hits;
}

/**
 * Lightweight local adapter used ONLY when AI_PROVIDER=mock so developers
 * can test streaming, grounding, core facts, clarifying questions,
 * prompt-injection resistance, and unanswered handoff flows offline.
 */
export function createMockAdapter() {
  return {
    name: 'mock',
    async streamChat({ systemPrompt, messages, onToken, signal }) {
      const lastUser = [...messages].reverse().find((m) => m.role === 'user');
      const query = (lastUser?.content || '').trim();
      const businessName = extractBusinessName(systemPrompt);

      let reply = '';

      if (INJECTION_RE.test(query)) {
        reply =
          `I'm only able to help with questions about ${businessName} using our published support info. How can I assist you today?`;
      } else if (GREETING_RE.test(query)) {
        reply = `Hi there! Welcome to ${businessName}. How can I help you today?`;
      } else if (THANKS_RE.test(query)) {
        reply = `You're very welcome! Let me know if there's anything else I can help you with at ${businessName}.`;
      } else {
        const faqs = parseFaqs(extractSection(systemPrompt, 'faqs'));
        const coreFacts = extractSection(systemPrompt, 'core_facts');
        const info = extractSection(systemPrompt, 'business_knowledge');
        const qTokens = tokenize(query);

        const scoredFaqs = faqs
          .map((faq) => ({
            faq,
            score: countMatches(faq.q, qTokens) * 2 + countMatches(faq.a, qTokens),
          }))
          .filter((item) => item.score > 0)
          .sort((a, b) => b.score - a.score);

        // Ask one clarifying question when a very short query matches multiple distinct FAQs equally
        if (
          qTokens.length <= 1 &&
          scoredFaqs.length >= 2 &&
          scoredFaqs[0].score === scoredFaqs[1].score
        ) {
          reply = `Could you clarify what you'd like to know? For example: "${scoredFaqs[0].faq.q}" or "${scoredFaqs[1].faq.q}"`;
        } else if (scoredFaqs.length > 0) {
          reply = scoredFaqs[0].faq.a;
        } else {
          const candidateLines = [coreFacts, info]
            .join('\n')
            .split(/\n+/)
            .map((l) => l.trim())
            .filter(
              (l) =>
                l &&
                l !== 'No additional business information provided.' &&
                !l.startsWith('Business Name:')
            );

          const scoredLines = candidateLines
            .map((line) => ({
              line,
              score: countMatches(line, qTokens),
            }))
            .filter((item) => item.score > 0)
            .sort((a, b) => b.score - a.score);

          if (scoredLines.length > 0 && qTokens.length > 0) {
            reply = scoredLines[0].line;
          } else {
            reply = `I don't have information about that in our support knowledge base yet, and I don't want to guess. Please click "Talk to a human" below to leave your name and email so our team can help you directly! ${UNANSWERED_MARKER}`;
          }
        }
      }

      const words = reply.split(/(\s+)/);
      for (const word of words) {
        if (signal?.aborted) break;
        onToken(word);
        await new Promise((r) => setTimeout(r, 15));
      }
    },
  };
}
