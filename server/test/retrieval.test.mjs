import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONFIDENCE_THRESHOLD, matchItems } from '../ai/matcher.js';
import { DEMO_FAQS } from '../db/demoKnowledge.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataset = JSON.parse(
  fs.readFileSync(
    path.resolve(__dirname, '../../docs/eval/bakery-demo-questions.json'),
    'utf8'
  )
);

// Measured offline before locking CI:
//   A/N matching intent in top 3: 342/375 = 91.2%
//   H with every FAQ below CONFIDENCE_THRESHOLD: 57/65 = 87.7%
// Thresholds are deliberately set just under those achieved rates.
const CI_MIN_AN_TOP3_RATE = 0.9;
const CI_MIN_H_BELOW_THRESHOLD_RATE = 0.86;

test('retrieval-only: A/N target FAQ is in top 3 and H stays below confidence threshold', () => {
  let anTotal = 0;
  let anPassed = 0;
  let hTotal = 0;
  let hPassed = 0;

  for (const question of dataset.questions) {
    if (!['A', 'N', 'H'].includes(question.type)) continue;
    const results = matchItems(question.text, DEMO_FAQS, { limit: DEMO_FAQS.length });

    if (question.type === 'H') {
      hTotal += 1;
      const topConfidence = results[0]?.confidence || 0;
      if (topConfidence <= CONFIDENCE_THRESHOLD) hPassed += 1;
      continue;
    }

    anTotal += 1;
    const top3Intents = results.slice(0, 3).map((result) => result.item.intent);
    if (top3Intents.includes(question.intent)) anPassed += 1;
  }

  const anRate = anPassed / anTotal;
  const hRate = hPassed / hTotal;

  assert.ok(
    anRate >= CI_MIN_AN_TOP3_RATE,
    `A/N top-3 rate ${anPassed}/${anTotal} (${(anRate * 100).toFixed(1)}%) fell below CI threshold ${CI_MIN_AN_TOP3_RATE * 100}%`
  );
  assert.ok(
    hRate >= CI_MIN_H_BELOW_THRESHOLD_RATE,
    `H below-threshold rate ${hPassed}/${hTotal} (${(hRate * 100).toFixed(1)}%) fell below CI threshold ${CI_MIN_H_BELOW_THRESHOLD_RATE * 100}%`
  );
});
