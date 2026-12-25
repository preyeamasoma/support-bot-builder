import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEMO_INFO_BLOCKS, DEMO_FAQS } from '../db/demoKnowledge.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataset = JSON.parse(
  fs.readFileSync(
    path.resolve(__dirname, '../../docs/eval/bakery-demo-questions.json'),
    'utf8'
  )
);

const knowledgeText = [
  ...DEMO_INFO_BLOCKS,
  ...DEMO_FAQS.flatMap((faq) => [faq.question, faq.answer]),
].join('\n');

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

test('every must_include string for A/N/L questions appears in the demo knowledge text', () => {
  const missing = [];
  for (const question of dataset.questions) {
    if (!['A', 'N', 'L'].includes(question.type)) continue;
    for (const needle of question.must_include || []) {
      if (!knowledgeText.includes(needle)) {
        missing.push(`${question.id}: ${needle}`);
      }
    }
  }
  assert.deepEqual(missing, []);
});

test('no H-type intent FAQ or distinguishing topic leaked into the demo knowledge text', () => {
  const hIntents = dataset.intents.filter((intent) => intent.type === 'H');
  const faqIntentIds = new Set(DEMO_FAQS.map((faq) => faq.intent));

  for (const intent of hIntents) {
    assert.ok(
      !faqIntentIds.has(intent.id),
      `H-type intent ${intent.id} must not have a demo FAQ`
    );
  }

  const forbiddenTopics = [
    // website_social
    'instagram',
    'facebook',
    'tiktok',
    'twitter',
    'social media',
    // other_allergens
    'peanut',
    'peanuts',
    'soy',
    'coconut',
    'mustard',
    'sulfite',
    'shellfish',
    'lupin',
    // nutrition_calories
    'calorie',
    'calories',
    'nutrition',
    'nutritional',
    'protein',
    'carbs',
    'macros',
    // discounts_promos
    'discount',
    'discounts',
    'coupon',
    'coupons',
    'promo',
    'promo code',
    'student discount',
    'military',
    'happy hour',
    // fundraiser_donation_request
    'fundraiser',
    'fundraising',
    'sponsor',
    'sponsorship',
    'charity',
    'silent auction',
    'raffle',
    'gift basket',
    // wedding_catering
    'wedding',
    'catering',
    'caterer',
    'espresso bar',
    // wholesale
    'wholesale',
    'resale',
    'resell',
    'supplier',
    // press_media
    'press',
    'media',
    'interview',
    'journalist',
    'blogger',
    'influencer',
    // jobs_hiring
    'hiring',
    'career',
    'careers',
    'job',
    'jobs',
    'employment',
    'internship',
    'apprenticeship',
    // private_events_venue
    'venue',
    'private event',
    'private events',
    'rent',
    'rental',
    'tasting',
    // baking_classes
    'baking class',
    'baking classes',
    'class',
    'classes',
    'workshop',
    'workshops',
    'lessons',
    'teach',
    // order_status
    'order status',
    'tracking',
    'track',
    'order confirmation',
    // recipe_request
    'recipe',
    'recipes',
    'bake at home',
    'formula',
  ];

  const lowerText = knowledgeText.toLowerCase();
  const leaked = forbiddenTopics.filter((topic) =>
    new RegExp(`\\b${escapeRegExp(topic.toLowerCase())}\\b`).test(lowerText)
  );

  assert.deepEqual(leaked, []);
});
