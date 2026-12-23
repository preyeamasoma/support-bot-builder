import { test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { config } from '../config.js';
import { getDb } from '../db/index.js';

test('test environment uses mock AI and an isolated temporary database', () => {
  assert.equal(config.aiProvider, 'mock');
  assert.equal(config.nodeEnv, 'test');

  const tempRoot = path.resolve(os.tmpdir());
  const dbPath = path.resolve(config.databasePath);
  assert.ok(dbPath.startsWith(tempRoot + path.sep), `expected temp DB, got ${dbPath}`);
  assert.equal(path.basename(dbPath), 'test.db');

  const db = getDb();
  const row = db.prepare('SELECT 1 AS ok').get();
  assert.equal(row.ok, 1);
});
