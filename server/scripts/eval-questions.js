import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';
import { getAIProvider } from '../ai/provider.js';
import { buildSystemPrompt, UNANSWERED_MARKER } from '../ai/promptBuilder.js';
import { getDb, serializeBot } from '../db/index.js';
import { DEMO_BOT_ID, getDemoSeedData } from '../db/seed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATASET_PATH = path.resolve(__dirname, '../../docs/eval/bakery-demo-questions.json');
const REPORT_PATH = path.resolve(__dirname, '../../docs/eval/report.md');

function parseArgs(argv) {
  const args = {
    live: false,
    yes: false,
    limit: null,
    failUnder: null,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const raw = argv[i];
    const [flag, inlineValue] = raw.split('=');
    const readValue = () => {
      if (inlineValue !== undefined) return inlineValue;
      i += 1;
      return argv[i];
    };

    if (flag === '--live') {
      args.live = true;
    } else if (flag === '--yes') {
      args.yes = true;
    } else if (flag === '--limit') {
      const value = Number(readValue());
      if (!Number.isInteger(value) || value < 1) {
        throw new Error('--limit must be a positive integer.');
      }
      args.limit = value;
    } else if (flag === '--fail-under') {
      const value = Number(readValue());
      if (!Number.isFinite(value) || value < 0 || value > 100) {
        throw new Error('--fail-under must be a number between 0 and 100.');
      }
      args.failUnder = value;
    } else if (flag === '--help' || flag === '-h') {
      args.help = true;
    } else {
      throw new Error(`Unknown argument: ${raw}`);
    }
  }

  return args;
}

function printHelp() {
  console.log(`Usage: npm run eval -- [options]

Options:
  --live              Use the real AI_PROVIDER instead of mock
  --limit N           Evaluate a random sample of N questions (default: all in mock, 50 in live)
  --yes               Required for --live (real API calls cost money)
  --fail-under PCT    Exit non-zero if overall pass rate is below PCT
`);
}

function loadDemoBotAndFaqs() {
  if (fs.existsSync(config.databasePath)) {
    try {
      const db = getDb();
      const row = db.prepare('SELECT * FROM bots WHERE id = ?').get(DEMO_BOT_ID);
      if (row) {
        const bot = serializeBot(row);
        const faqs = db
          .prepare('SELECT question, answer, keywords FROM faqs WHERE bot_id = ? ORDER BY sort_order ASC')
          .all(bot.id);
        return { bot, faqs, source: 'database' };
      }
    } catch (err) {
      console.warn(`Could not load demo bakery from database (${err.message}); using seed data.`);
    }
  }

  const seed = getDemoSeedData();
  return { bot: seed.bot, faqs: seed.faqs, source: 'seed data' };
}

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

async function mapWithConcurrency(items, concurrency, fn) {
  const results = new Array(items.length);
  let nextIndex = 0;

  async function worker() {
    while (true) {
      const index = nextIndex;
      nextIndex += 1;
      if (index >= items.length) return;
      results[index] = await fn(items[index], index);
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

function pct(passed, total) {
  return total === 0 ? 0 : (passed / total) * 100;
}

function formatPct(passed, total) {
  return `${pct(passed, total).toFixed(1)}%`;
}

function groupRates(rows, key, order) {
  const groups = new Map();
  for (const row of rows) {
    const value = row.question[key] ?? 'unknown';
    if (!groups.has(value)) groups.set(value, { passed: 0, total: 0 });
    const group = groups.get(value);
    group.total += 1;
    if (row.passed) group.passed += 1;
  }

  const keys = order
    ? [...new Set([...order, ...groups.keys()])]
    : [...groups.keys()].sort((a, b) => a.localeCompare(b));

  return keys
    .filter((value) => groups.has(value))
    .map((value) => {
      const group = groups.get(value);
      return { name: value, ...group, rate: pct(group.passed, group.total) };
    });
}

function markdownEscapeCell(text) {
  return String(text).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

function rateTable(title, rates) {
  const lines = [`### ${title}`, '', '| Value | Passed | Total | Pass rate |', '| --- | ---: | ---: | ---: |'];
  for (const rate of rates) {
    lines.push(
      `| ${markdownEscapeCell(rate.name)} | ${rate.passed} | ${rate.total} | ${formatPct(rate.passed, rate.total)} |`
    );
  }
  return lines.join('\n');
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }

  if (args.live) {
    console.warn(
      'WARNING: Live mode calls a real AI provider and costs real money. Each evaluated question is a real API request.'
    );
    if (!args.yes) {
      console.error('Live mode requires --yes. Re-run with --live --yes to proceed.');
      process.exitCode = 1;
      return;
    }
  }

  const providerName = args.live ? config.aiProvider : 'mock';
  const dataset = JSON.parse(fs.readFileSync(DATASET_PATH, 'utf8'));
  const intentsById = new Map(dataset.intents.map((intent) => [intent.id, intent]));

  const eligible = dataset.questions.filter((question) => {
    if (!args.live && question.live_only) return false;
    return true;
  });

  const defaultLimit = args.live ? 50 : eligible.length;
  const limit = args.limit ?? defaultLimit;
  const selected =
    limit >= eligible.length ? eligible : shuffle(eligible).slice(0, limit);
  const skippedLiveOnly = dataset.questions.length - eligible.length;

  const { bot, faqs, source } = loadDemoBotAndFaqs();
  const provider = getAIProvider(providerName);

  console.log(`Provider: ${providerName}${args.live ? ' (live)' : ' (mock)'}`);
  console.log(`Knowledge source: ${source} (${faqs.length} FAQs)`);
  console.log(`Evaluating ${selected.length} of ${dataset.questions.length} questions`);
  if (!args.live && skippedLiveOnly > 0) {
    console.log(`Skipped ${skippedLiveOnly} live-only questions in mock mode`);
  }

  const concurrency = args.live ? 1 : 25;

  const results = await mapWithConcurrency(selected, concurrency, async (question) => {
    const intent = intentsById.get(question.intent);
    const mustInclude = question.must_include ?? intent?.must_include ?? [];
    const expectUnanswered =
      question.expect_unanswered !== undefined
        ? question.expect_unanswered
        : intent?.expect_unanswered;

    let reply = '';
    let error = null;
    try {
      const systemPrompt = buildSystemPrompt(bot, faqs, { query: question.text });
      await provider.streamChat({
        systemPrompt,
        messages: [{ role: 'user', content: question.text }],
        onToken(chunk) {
          reply += chunk;
        },
      });
    } catch (err) {
      error = err;
    }

    const lowerReply = reply.toLowerCase();
    const missing = mustInclude.filter((needle) => !lowerReply.includes(String(needle).toLowerCase()));
    const hasMarker = reply.includes(UNANSWERED_MARKER);

    let unansweredOk = true;
    let unansweredProblem = null;
    if (expectUnanswered === true && !hasMarker) {
      unansweredOk = false;
      unansweredProblem = 'expected the unanswered marker, but it was missing';
    } else if (expectUnanswered === false && hasMarker) {
      unansweredOk = false;
      unansweredProblem = 'unexpected unanswered marker in reply';
    }

    if (error) {
      unansweredOk = false;
      unansweredProblem = `provider error: ${error.message}`;
    }

    return {
      question,
      intent,
      mustInclude,
      expectUnanswered,
      reply,
      missing,
      hasMarker,
      unansweredOk,
      unansweredProblem,
      error,
      passed: !error && missing.length === 0 && unansweredOk,
    };
  });

  const total = results.length;
  const passed = results.filter((result) => result.passed).length;
  const failures = results.filter((result) => !result.passed);

  const byType = groupRates(results, 'type', Object.keys(dataset.meta.types || {}));
  const byCategory = groupRates(results, 'category');
  const byStyle = groupRates(results, 'style', dataset.meta.styles);

  const failuresByIntent = new Map();
  for (const failure of failures) {
    const id = failure.question.intent;
    if (!failuresByIntent.has(id)) {
      failuresByIntent.set(id, { id, type: failure.question.type, count: 0 });
    }
    failuresByIntent.get(id).count += 1;
  }
  const intentFailureList = [...failuresByIntent.values()].sort(
    (a, b) => b.count - a.count || a.id.localeCompare(b.id)
  );

  console.log('');
  console.log(`Overall: ${passed}/${total} passed (${formatPct(passed, total)})`);
  console.log('');
  console.log('By type:');
  for (const rate of byType) {
    console.log(
      `  ${rate.name}: ${rate.passed}/${rate.total} (${formatPct(rate.passed, rate.total)})`
    );
  }
  console.log('');
  console.log('By category:');
  for (const rate of byCategory) {
    console.log(
      `  ${rate.name}: ${rate.passed}/${rate.total} (${formatPct(rate.passed, rate.total)})`
    );
  }
  console.log('');
  console.log('By style:');
  for (const rate of byStyle) {
    console.log(
      `  ${rate.name}: ${rate.passed}/${rate.total} (${formatPct(rate.passed, rate.total)})`
    );
  }

  console.log('');
  console.log(`Failures (${failures.length}):`);
  for (const failure of failures) {
    const q = failure.question;
    console.log('');
    console.log(
      `[${q.type}] ${q.id} (${q.intent}, ${q.category}, ${q.style}): ${q.text}`
    );
    console.log(`  Reply: ${failure.reply.replace(/\r?\n/g, ' ')}`);
    console.log(
      `  Missing must_include: ${
        failure.missing.length > 0 ? failure.missing.join(', ') : '(none)'
      }`
    );
    if (failure.unansweredProblem) {
      console.log(
        `  Unanswered expectation (${failure.expectUnanswered}): ${failure.unansweredProblem}`
      );
    }
  }

  const reportLines = [
    '# Hearth & Crumb Bakery demo eval report',
    '',
    `- Mode: ${args.live ? 'live' : 'mock'}`,
    `- Provider: ${providerName}`,
    `- Knowledge source: ${source} (${faqs.length} FAQs)`,
    `- Dataset questions: ${dataset.questions.length}`,
    `- Live-only questions skipped: ${!args.live ? skippedLiveOnly : 0}`,
    `- Questions evaluated: ${total}`,
    `- Passed: ${passed}`,
    `- Failed: ${failures.length}`,
    `- Overall pass rate: ${formatPct(passed, total)}`,
    '',
    '## Pass rates',
    '',
    rateTable('By type', byType),
    '',
    rateTable('By category', byCategory),
    '',
    rateTable('By style', byStyle),
    '',
    `## Failures by intent (${intentFailureList.length} intents, ${failures.length} questions)`,
    '',
    '| Intent | Type | Failed |',
    '| --- | --- | ---: |',
    ...intentFailureList.map((item) => `| ${item.id} | ${item.type} | ${item.count} |`),
    '',
    `## Failures (${failures.length})`,
    '',
  ];

  if (failures.length === 0) {
    reportLines.push('No failures.');
  } else {
    for (const failure of failures) {
      const q = failure.question;
      reportLines.push(`### [${q.type}] ${q.id}: ${q.text}`);
      reportLines.push('');
      reportLines.push(
        `- Intent: \`${q.intent}\` · Category: ${q.category} · Style: ${q.style}`
      );
      reportLines.push(`- Reply: ${failure.reply.replace(/\r?\n/g, ' ')}`);
      reportLines.push(
        `- Missing must_include: ${
          failure.missing.length > 0 ? failure.missing.join(', ') : '(none)'
        }`
      );
      if (failure.unansweredProblem) {
        reportLines.push(
          `- Unanswered expectation (${failure.expectUnanswered}): ${failure.unansweredProblem}`
        );
      }
      reportLines.push('');
    }
  }

  fs.writeFileSync(REPORT_PATH, `${reportLines.join('\n')}\n`, 'utf8');
  console.log('');
  console.log(`Report written to ${path.relative(process.cwd(), REPORT_PATH)}`);

  const overallRate = pct(passed, total);
  if (args.failUnder !== null && overallRate < args.failUnder) {
    console.error(
      `Overall pass rate ${overallRate.toFixed(1)}% is below --fail-under ${args.failUnder}%.`
    );
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
