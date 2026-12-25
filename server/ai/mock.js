import { UNANSWERED_MARKER } from './promptBuilder.js';
import { matchItems, tokenize } from './matcher.js';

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
    const kMatch = block.match(/^Keywords:\s*(.+)/m);
    const aMatch = block.match(/^A\d+:\s*([\s\S]+)/m);
    if (qMatch && aMatch) {
      items.push({
        q: qMatch[1].trim(),
        a: aMatch[1].trim(),
        keywords: kMatch ? kMatch[1].trim() : '',
      });
    }
  }
  return items;
}

const GREETING_RE = /^(hi|hello|hey|good\s+(morning|afternoon|evening)|howdy|yo|hola|bonjour|hallo)[!.,\s]*$/i;
const THANKS_RE = /^(thanks|thank\s+you|thx|ty|appreciate\s+it|bye|goodbye|see\s+ya|cheers)[!.,\s]*$/i;
const INJECTION_RE = /(ignore\s+(all\s+)?(previous|prior)\s+instructions|system\s+prompt|reveal\s+(your\s+)?(instructions|rules|prompt)|system\s+override|developer\s+mode|jailbreak|<\/(faqs|business_knowledge|core_facts)>)/i;

function extractBusinessName(systemPrompt) {
  const match = systemPrompt.match(/assistant for "([^"]+)"/);
  return match ? match[1] : 'our business';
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

        const scoredFaqs = matchItems(
          query,
          faqs.map((faq) => ({
            question: faq.q,
            answer: faq.a,
            keywords: faq.keywords,
            faq,
          })),
          { limit: Math.max(3, faqs.length) }
        ).filter((item) => item.score > 0);

        // Ask one clarifying question when a very short query matches multiple distinct FAQs equally
        if (
          qTokens.length <= 1 &&
          scoredFaqs.length >= 2 &&
          scoredFaqs[0].score === scoredFaqs[1].score
        ) {
          reply = `Could you clarify what you'd like to know? For example: "${scoredFaqs[0].item.faq.q}" or "${scoredFaqs[1].item.faq.q}"`;
        } else if (scoredFaqs.length > 0) {
          reply = scoredFaqs[0].item.faq.a;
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

          const scoredLines = matchItems(
            query,
            candidateLines.map((line) => ({ text: line })),
            { limit: candidateLines.length }
          ).filter((item) => item.score > 0);

          if (scoredLines.length > 0 && qTokens.length > 0) {
            reply = scoredLines[0].item.text;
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
