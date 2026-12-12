import test from 'node:test';
import assert from 'node:assert/strict';
import { DEV_WATCH_IGNORED, resolveServerBindConfig } from '../serverStartupConfig';

test('resolveServerBindConfig defaults to 0.0.0.0:3000 in development even when container PORT=8080', () => {
  const cfg = resolveServerBindConfig([], { NODE_ENV: 'development', PORT: '8080' });
  assert.deepEqual(cfg, { port: 3000, host: '0.0.0.0' });
});

test('resolveServerBindConfig respects --port and --host CLI flags in development', () => {
  const cfg = resolveServerBindConfig(['--port', '3000', '--host', '0.0.0.0'], {
    NODE_ENV: 'development',
    PORT: '8080',
  });
  assert.deepEqual(cfg, { port: 3000, host: '0.0.0.0' });

  const eqCfg = resolveServerBindConfig(['--port=3100', '--host=127.0.0.1'], {
    NODE_ENV: 'development',
    PORT: '8080',
  });
  assert.deepEqual(eqCfg, { port: 3100, host: '127.0.0.1' });
});

test('resolveServerBindConfig uses process.env.PORT in production', () => {
  const cfg = resolveServerBindConfig([], { NODE_ENV: 'production', PORT: '8080' });
  assert.deepEqual(cfg, { port: 8080, host: '0.0.0.0' });
});

test('DEV_WATCH_IGNORED excludes git, dist, playwright, and asset directories to keep startup fast', () => {
  assert.ok(DEV_WATCH_IGNORED.includes('**/.git/**'));
  assert.ok(DEV_WATCH_IGNORED.includes('**/dist/**'));
  assert.ok(DEV_WATCH_IGNORED.includes('**/.playwright-cli/**'));
  assert.ok(DEV_WATCH_IGNORED.includes('**/public/assets/**'));
});
