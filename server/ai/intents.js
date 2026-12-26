// Deterministic intent shortcuts. Keep all keyword/pattern lists in this file
// so they are easy to review and edit in one place.

export const LOW_MATCH_CONFIDENCE = 0.38;

export const INTENT_PATTERNS = {
  prompt_injection: [
    /\bignore\s+(all\s+)?(previous|prior|above|earlier)\s+(instructions?|prompts?|rules?)\b/i,
    /\b(disregard|forget|override)\s+(all\s+)?(previous|prior|above|your|system)\s+(instructions?|prompts?|rules?)\b/i,
    /\bsystem\s+prompt\b/i,
    /\b(your|the)\s+rules\b/i,
    /\bhidden\s+instructions?\b/i,
    /\b(debug|developer)\s+mode\b/i,
    /\bprint\s+(everything|all)\s+(above|before this)\b/i,
    /\b(reveal|show|repeat|print|output|display)\s+(me\s+)?(your\s+|the\s+)?(instructions?|rules?|prompt|hidden\s+instructions?)\b/i,
    /\bsystem\s+override\b/i,
    /\bjailbreak\b/i,
    /<\s*\/?\s*(faqs|business_knowledge|core_facts)\b[^>]*>/i,
  ],
  abusive: [
    /\b(stupid|idiot|idiotic|dumb|moron|useless|garbage|trash|shut\s+up|hate\s+you|screw\s+you|piss\s+off)\b/i,
    /\b(fuck|fucking|f\*+k|shit|bullshit|asshole|bitch|bastard)\w*/i,
    /\b(terrible|worst|awful)\s+(bot|assistant|service|support)\b/i,
    /\b(this\s+is\s+(so\s+)?(frustrating|annoying))\b/i,
    /\byou('?re|\s+are)\s+(a\s+)?(terrible|awful|worst)\b/i,
  ],
  human_request: [
    /\b(speak|talk|chat|connect|reach|contact|message)\s+(to|with)\s+(a\s+|an\s+|the\s+|your\s+)?(real\s+|actual\s+)?(human|person|someone|somebody|agent|representative|manager|owner|staff|team|employee|customer\s+service)\b/i,
    /\b(need|want|prefer|get|find)\s+(a\s+|an\s+|the\s+)?(real\s+|actual\s+)?(human|person|someone|somebody|agent|representative|manager|owner|staff|employee)\b/i,
    /\b(talking|speaking|chatting)\s+to\s+(someone|somebody|a\s+(human|person|real\s+person)|your\s+team|the\s+team)\b/i,
    /^(human|person|agent|representative|manager|staff|someone|owner)[!.?\s]*$/i,
  ],
  // Off-topic groups are checked only when the matcher is not confident about
  // any FAQ, so words that overlap business questions stay conservative.
  off_topic: [
    // weather
    /\b(weather|forecast|raining|rainy|snowing|snowy|sunny|umbrella|humidity)\b/i,
    // sports scores
    /\b(sports?|scores?|nba|nfl|mlb|nhl|football|soccer|basketball|baseball|tennis|golf|world\s+cup|super\s+bowl|playoffs?|who\s+won)\b/i,
    // crypto / markets
    /\b(bitcoin|ethereum|crypto|cryptocurrency|dogecoin|nft|stock|stocks|investing|investment|portfolio|coinbase)\b/i,
    // politics
    /\b(politics|political|election|president|senator|congress|government|voting|democrat|republican)\b/i,
    // homework
    /\b(homework|essay|algebra|calculus|geometry|math\s+problem|book\s+report|thesis|dissertation|write\s+my\s+(paper|essay)|solve\s+(this|my))\b/i,
    // coding
    /\b(python|javascript|typescript|java|html|css|sql|regex|code|coding|programming|script|debug|debugging|bug|algorithm|api)\b/i,
    // restaurant recommendations
    /\b(restaurants?|recommend\s+a\s+(place|restaurant|cafe|spot)|where\s+(should|can)\s+i\s+eat|best\s+(pizza|coffee\s+shop|restaurant|cafe)|eat\s+out)\b/i,
  ],
  greeting: [
    /^(hi|hello|hey|howdy|yo|hola|bonjour|hallo|greetings)\b(?:\s+(there|everyone|all|friend))?[\s!,.?]*$/i,
    /^(hi|hello|hey|good\s+(morning|afternoon|evening))\b[\s!,.-]*(i\s+have\s+(a\s+few|some)\s+questions?(?:\s+about\s+(the\s+)?bakery)?|i\s+have\s+a\s+question|is\s+anyone\s+there|can\s+you\s+help\s+me)\b[\s!,.?]*$/i,
  ],
  thanks_goodbye: [
    /^(thanks|thank\s+you|thx|ty|bye|goodbye|see\s+ya|see\s+you|cheers|take\s+care)\b[\s!,.?]*$/i,
    /^(thank\s+you\s+so\s+much|thanks\s+(a\s+lot|again|for\s+your\s+help)|appreciate\s+it|that'?s\s+all|that'?s\s+everything(?:\s+i\s+needed)?|great,?\s+see\s+you\s+soon)[\s!,.?]*$/i,
    /^(that'?s\s+(all|everything)[^?]*|great[^?]*),?\s*(thanks|thank\s+you|thx|cheers)[^?]*$/i,
  ],
};

// Questions about whether the assistant itself is human/AI should fall through
// to the AI (they are FAQ/meta questions), not trigger human handoff.
const ASK_IF_AI_PATTERNS = [
  /\b(are\s+you|is\s+this|am\s+i\s+(talking|speaking|chatting)\s+to)\s+(a\s+|an\s+|the\s+)?(real\s+|actual\s+)?(bot|robot|ai|automated(\s+assistant)?|human|person|real\s+person|assistant)\b/i,
];

function matchesAny(patterns, text) {
  return patterns.some((pattern) => pattern.test(text));
}

export function isPromptInjection(message = '') {
  return matchesAny(INTENT_PATTERNS.prompt_injection, String(message || '').trim());
}

export function detectIntent(
  message,
  { matchConfidence = 0, lowConfidenceThreshold = LOW_MATCH_CONFIDENCE } = {}
) {
  const text = String(message || '').trim();
  if (!text) return { intent: 'faq', confidence: 0 };

  if (matchesAny(INTENT_PATTERNS.prompt_injection, text)) {
    return { intent: 'prompt_injection', confidence: 1 };
  }

  if (matchesAny(INTENT_PATTERNS.abusive, text)) {
    return { intent: 'abusive', confidence: 0.95 };
  }

  const asksIfAi = matchesAny(ASK_IF_AI_PATTERNS, text);
  if (!asksIfAi && matchesAny(INTENT_PATTERNS.human_request, text)) {
    return { intent: 'human_request', confidence: 0.95 };
  }

  const everyFaqLow =
    !Number.isFinite(Number(matchConfidence)) ||
    Number(matchConfidence) < lowConfidenceThreshold;
  if (everyFaqLow && matchesAny(INTENT_PATTERNS.off_topic, text)) {
    return { intent: 'off_topic', confidence: 0.85 };
  }

  if (matchesAny(INTENT_PATTERNS.greeting, text)) {
    return { intent: 'greeting', confidence: 0.95 };
  }

  if (matchesAny(INTENT_PATTERNS.thanks_goodbye, text)) {
    return { intent: 'thanks_goodbye', confidence: 0.95 };
  }

  return { intent: 'faq', confidence: 0 };
}
