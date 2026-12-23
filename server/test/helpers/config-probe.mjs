import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Stub dotenv before importing config.js so the probe never reads a local .env.
const require = createRequire(import.meta.url);
const dotenv = require('dotenv');
dotenv.config = () => ({ parsed: {} });

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const configUrl = pathToFileURL(path.resolve(__dirname, '../../config.js')).href;

try {
  const { config } = await import(configUrl);
  console.log(
    JSON.stringify({
      loaded: true,
      nodeEnv: config.nodeEnv,
      jwtSecretLength: config.jwtSecret.length,
    })
  );
} catch (err) {
  console.error(err?.message || String(err));
  process.exit(1);
}
