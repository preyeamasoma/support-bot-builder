import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const probePath = path.join(__dirname, 'helpers', 'config-probe.mjs');

const DEV_FALLBACK = 'dev-only-secret-change-in-production';
const ENV_EXAMPLE_PLACEHOLDER = 'change-this-to-a-long-random-secret-in-production';

function runProbe({ nodeEnv, jwtSecret } = {}) {
  const env = { ...process.env, NODE_ENV: nodeEnv };
  if (jwtSecret === undefined) {
    delete env.JWT_SECRET;
  } else {
    env.JWT_SECRET = jwtSecret;
  }
  return spawnSync(process.execPath, [probePath], {
    env,
    encoding: 'utf8',
    timeout: 15000,
  });
}

test('production startup throws when JWT_SECRET is missing', () => {
  const result = runProbe({ nodeEnv: 'production' });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /JWT_SECRET is required/);
});

test('production startup throws when JWT_SECRET is weak (shorter than 32 characters)', () => {
  const result = runProbe({ nodeEnv: 'production', jwtSecret: 'too-short-secret' });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /at least 32 characters/);
});

test('production startup throws for the dev fallback secret', () => {
  const result = runProbe({ nodeEnv: 'production', jwtSecret: DEV_FALLBACK });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /must not be the development fallback/);
});

test('production startup throws for the .env.example placeholder secret', () => {
  const result = runProbe({ nodeEnv: 'production', jwtSecret: ENV_EXAMPLE_PLACEHOLDER });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /must not be the development fallback/);
});

test('production startup succeeds with a strong JWT_SECRET', () => {
  const result = runProbe({ nodeEnv: 'production', jwtSecret: 's'.repeat(48) });

  assert.equal(result.status, 0, result.stderr);
  const output = JSON.parse(result.stdout.trim());
  assert.equal(output.loaded, true);
  assert.equal(output.nodeEnv, 'production');
  assert.equal(output.jwtSecretLength, 48);
});

test('development still allows the dev fallback when JWT_SECRET is missing', () => {
  const result = runProbe({ nodeEnv: 'development' });

  assert.equal(result.status, 0, result.stderr);
  const output = JSON.parse(result.stdout.trim());
  assert.equal(output.loaded, true);
  assert.equal(output.nodeEnv, 'development');
  assert.equal(output.jwtSecretLength, DEV_FALLBACK.length);
});
