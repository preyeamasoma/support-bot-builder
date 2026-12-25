import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  allowedTypoDistance,
  editDistance,
  matchItems,
  normalizeText,
  stemWord,
  tokenize,
} from '../ai/matcher.js';

function tokensOverlap(a, b) {
  const aTokens = new Set(tokenize(a));
  return tokenize(b).some((token) => aTokens.has(token));
}

test('normalization lowercases, strips punctuation, and expands slang and abbreviations', () => {
  assert.equal(
    normalizeText('U wanna know ur hrs? THX, pls w/o wi-fi'),
    'you want to know your hours thanks please without wifi'
  );
  assert.equal(normalizeText('Gonna check Wi-Fi!'), 'going to check wifi');
  assert.deepEqual(tokenize('HRS?'), tokenize('hours'));
});

test('light stemming handles -s, -es, -ing, -ed, and -ly with a minimum word length', () => {
  assert.equal(stemWord('hours'), stemWord('hour'));
  assert.equal(stemWord('prices'), stemWord('price'));
  assert.equal(stemWord('opening'), stemWord('open'));
  assert.equal(stemWord('closed'), stemWord('close'));
  assert.equal(stemWord('quickly'), stemWord('quick'));
  assert.equal(stemWord('as'), 'as');
  assert.equal(stemWord('gas'), 'gas');
  assert.deepEqual(tokenize('cakes'), tokenize('cake'));
});

test('generic synonyms map related words and phrases together', () => {
  const pairs = [
    ['how much', 'price'],
    ['open', 'schedule'],
    ['closing', 'hours'],
    ['located', 'directions'],
    ['address', 'where'],
    ['deliver', 'courier'],
    ['delivery', 'drop off'],
    ['vegan', 'plant-based'],
    ['gluten-free', 'celiac'],
    ['wheat-free', 'gluten-free'],
    ['refund', 'money back'],
    ['return', 'exchange'],
    ['human', 'person'],
    ['agent', 'staff'],
  ];
  for (const [a, b] of pairs) {
    assert.ok(tokensOverlap(a, b), `expected "${a}" and "${b}" to share a token`);
  }
});

test('typo tolerance allows one edit from 5 letters and two edits from 9 letters', () => {
  assert.equal(allowedTypoDistance(4), 0);
  assert.equal(allowedTypoDistance(5), 1);
  assert.equal(allowedTypoDistance(8), 1);
  assert.equal(allowedTypoDistance(9), 2);
  assert.equal(editDistance('huors', 'hours'), 1);

  const results = matchItems('Do you delivry to Portland?', [
    { id: 'hours', question: 'What are your opening hours?', answer: 'We are open daily.' },
    {
      id: 'delivery',
      question: 'Do you deliver to Portland?',
      answer: 'Yes, local delivery is available.',
      keywords: 'delivery, courier',
    },
  ]);
  assert.equal(results[0].item.id, 'delivery');
  assert.ok(results[0].confidence > 0.5);
  assert.ok(results[0].score > results[1].score);
});

test('ranking weights keywords over question over answer, returns top-k, and bonuses phrases', () => {
  const items = [
    { id: 'answer', question: 'General help', answer: 'Our refund policy is simple.' },
    { id: 'question', question: 'What is your refund policy?', answer: 'Ask us.' },
    { id: 'keywords', question: 'Help', answer: 'See below.', keywords: 'refund policy' },
  ];
  const results = matchItems('refund policy', items, { limit: 2 });
  assert.equal(results.length, 2);
  assert.equal(results[0].item.id, 'keywords');
  assert.ok(results[0].score > results[1].score);
  assert.ok(results[0].confidence >= 0 && results[0].confidence <= 1);

  const phraseResults = matchItems(
    'birthday cake',
    [
      { id: 'scattered', question: 'Do you make cake for a birthday?' },
      { id: 'phrase', question: 'Do you make birthday cake?' },
    ],
    { limit: 2 }
  );
  assert.equal(phraseResults[0].item.id, 'phrase');
  assert.ok(phraseResults[0].score > phraseResults[1].score);
});
