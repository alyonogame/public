import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  buildCloudinaryUploadParams,
  cleanCredentialValue,
  extractCloudinaryEnvCredentials,
  extractCloudinarySettingsCredentials,
  parseCloudinaryUrl,
  resolveCloudinaryCredentialsFromSources,
} from '../services/cloudinaryConfigService';

test('cleanCredentialValue trims whitespace and strips wrapping quotes', () => {
  assert.equal(cleanCredentialValue('  "my_cloud"  '), 'my_cloud');
  assert.equal(cleanCredentialValue("'secret_key'"), 'secret_key');
  assert.equal(cleanCredentialValue('YOUR_API_KEY'), '');
  assert.equal(cleanCredentialValue('undefined'), '');
});

test('parseCloudinaryUrl extracts apiKey, apiSecret, and cloudName', () => {
  assert.deepEqual(parseCloudinaryUrl('cloudinary://123456:ab%2Bcd@demo-cloud'), {
    cloudName: 'demo-cloud',
    apiKey: '123456',
    apiSecret: 'ab+cd',
  });
  assert.deepEqual(parseCloudinaryUrl('invalid-url'), {
    cloudName: '',
    apiKey: '',
    apiSecret: '',
  });
});

test('extractCloudinaryEnvCredentials supports CLOUDINARY_*, VITE_CLOUDINARY_*, and CLOUDINARY_URL aliases', () => {
  const vitePrefixed = extractCloudinaryEnvCredentials({
    VITE_CLOUDINARY_CLOUD_NAME: '"vite-cloud"',
    VITE_CLOUDINARY_API_KEY: '999',
    VITE_CLOUDINARY_API_SECRET: 'sec',
    CLOUDINARY_UPLOAD_FOLDER: 'custom_folder',
    VITE_CLOUDINARY_UPLOAD_PRESET: 'unsigned_p',
  });
  assert.deepEqual(vitePrefixed, {
    cloudName: 'vite-cloud',
    apiKey: '999',
    apiSecret: 'sec',
    folder: 'custom_folder',
    uploadPreset: 'unsigned_p',
  });

  const urlBased = extractCloudinaryEnvCredentials({
    CLOUDINARY_URL: 'cloudinary://111:222@url-cloud',
  });
  assert.equal(urlBased.cloudName, 'url-cloud');
  assert.equal(urlBased.apiKey, '111');
  assert.equal(urlBased.apiSecret, '222');
  assert.equal(urlBased.folder, 'uploads');
});

test('resolveCloudinaryCredentialsFromSources prioritizes complete Firebase/Admin settings over env, and falls back to env cleanly', () => {
  const envCreds = extractCloudinaryEnvCredentials({
    CLOUDINARY_CLOUD_NAME: 'env-cloud',
    CLOUDINARY_API_KEY: 'env-key',
    CLOUDINARY_API_SECRET: 'env-secret',
  });

  const emptySettings = extractCloudinarySettingsCredentials({});
  const fromEnv = resolveCloudinaryCredentialsFromSources(envCreds, emptySettings);
  assert.equal(fromEnv.source, 'env');
  assert.equal(fromEnv.cloudName, 'env-cloud');

  const fullSettings = extractCloudinarySettingsCredentials({
    cloudinary_cloud_name: 'fb-cloud',
    cloudinary_api_key: 'fb-key',
    cloudinary_api_secret: 'fb-secret',
  });
  const fromSettings = resolveCloudinaryCredentialsFromSources(envCreds, fullSettings);
  assert.equal(fromSettings.source, 'admin_settings');
  assert.equal(fromSettings.cloudName, 'fb-cloud');

  // Partial settings (e.g. cloudName only without key/secret/preset) should still resolve complete env credentials
  const partialSettings = extractCloudinarySettingsCredentials({
    cloudinary_cloud_name: 'partial-cloud',
  });
  const fallbackEnv = resolveCloudinaryCredentialsFromSources(envCreds, partialSettings);
  assert.equal(fallbackEnv.source, 'env');
  assert.equal(fallbackEnv.cloudName, 'env-cloud');
});

test('buildCloudinaryUploadParams produces exact SHA-1 signature for signed mode and preset payload for unsigned mode', () => {
  const signed = buildCloudinaryUploadParams(
    {
      cloudName: 'demo',
      apiKey: '12345',
      apiSecret: 'mysecret',
      folder: 'uploads',
      uploadPreset: 'ignored_when_signed',
    },
    1700000000
  );
  assert.ok(signed && signed.mode === 'signed');
  const expectedSig = crypto.createHash('sha1').update('folder=uploads&timestamp=1700000000mysecret').digest('hex');
  assert.equal(signed.signature, expectedSig);
  assert.equal(signed.folder, 'uploads');

  const unsigned = buildCloudinaryUploadParams({
    cloudName: 'demo',
    apiKey: '',
    apiSecret: '',
    folder: 'uploads',
    uploadPreset: 'my_unsigned_preset',
  });
  assert.deepEqual(unsigned, {
    mode: 'unsigned',
    cloudName: 'demo',
    uploadPreset: 'my_unsigned_preset',
    folder: 'uploads',
  });
});

test('uploadRouter endpoints handle env credentials, multipart uploads, JSON base64 uploads, URL SSRF blocking, and connection testing', async () => {
  const express = (await import('express')).default;
  const uploadRouter = (await import('../routes/uploadRoutes')).default;
  const { clearCloudinaryConfigCache } = await import('../services/cloudinaryConfigService');

  const prevEnv = {
    CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME,
    CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY,
    CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET,
    CLOUDINARY_FOLDER: process.env.CLOUDINARY_FOLDER,
  };
  const origFetch = globalThis.fetch;

  clearCloudinaryConfigCache();
  process.env.CLOUDINARY_CLOUD_NAME = '"unit-test-cloud"';
  process.env.CLOUDINARY_API_KEY = '777888';
  process.env.CLOUDINARY_API_SECRET = 'super_secret_val';
  process.env.CLOUDINARY_FOLDER = 'unit_folder';

  let cloudinaryCalls = 0;
  let destroyCalls = 0;
  globalThis.fetch = (async (input: any, init?: any) => {
    const url = typeof input === 'string' ? input : input?.url || '';
    if (url.includes('api.cloudinary.com') && url.endsWith('/image/upload')) {
      cloudinaryCalls += 1;
      const body = init?.body as FormData;
      assert.ok(body instanceof FormData, 'Expected FormData upload to Cloudinary');
      assert.equal(body.get('api_key'), '777888');
      assert.equal(body.get('folder'), 'unit_folder');
      assert.ok(body.get('signature'));
      return new Response(
        JSON.stringify({
          secure_url: 'https://res.cloudinary.com/unit-test-cloud/image/upload/v1/unit_folder/test.webp',
          public_id: 'unit_folder/test',
          width: 100,
          height: 100,
          format: 'webp',
          bytes: 512,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url.includes('api.cloudinary.com') && url.endsWith('/image/destroy')) {
      destroyCalls += 1;
      return new Response(JSON.stringify({ result: 'ok' }), { status: 200 });
    }
    return origFetch(input, init);
  }) as typeof fetch;

  const app = express();
  app.use(express.json({ limit: '5mb' }));
  app.use(uploadRouter);

  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    // 1. Signature endpoint with env credentials
    const sigRes = await origFetch(`${baseUrl}/api/v1/admin/upload/signature`);
    assert.equal(sigRes.status, 200);
    const sigJson: any = await sigRes.json();
    assert.equal(sigJson.status, 'OK');
    assert.equal(sigJson.mode, 'signed');
    assert.equal(sigJson.cloud_name, 'unit-test-cloud');
    assert.equal(sigJson.folder, 'unit_folder');
    assert.ok(sigJson.signature);

    // 2. End-to-end connection test endpoint
    const testRes = await origFetch(`${baseUrl}/api/v1/admin/upload/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(testRes.status, 200);
    const testJson: any = await testRes.json();
    assert.equal(testJson.success, true);
    assert.equal(testJson.cloud_name, 'unit-test-cloud');

    // 3. Multipart upload
    const form = new FormData();
    form.append('file', new Blob([Buffer.from('fake-webp-bytes')], { type: 'image/webp' }), 'icon.webp');
    const mpRes = await origFetch(`${baseUrl}/api/v1/admin/upload`, {
      method: 'POST',
      body: form,
    });
    assert.equal(mpRes.status, 200);
    const mpJson: any = await mpRes.json();
    assert.equal(mpJson.status, 'OK');
    assert.match(mpJson.secure_url, /^https:\/\/res\.cloudinary\.com\/unit-test-cloud\//);

    // 4. Base64 JSON upload (with charset parameter in data URI)
    const b64Res = await origFetch(`${baseUrl}/api/v1/admin/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        image_base64: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
      }),
    });
    assert.equal(b64Res.status, 200);
    const b64Json: any = await b64Res.json();
    assert.equal(b64Json.status, 'OK');

    // 5. Internal/SSRF external URL blocked cleanly
    const ssrfRes = await origFetch(`${baseUrl}/api/v1/admin/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image_url: 'http://127.0.0.1:8080/secret.png' }),
    });
    assert.equal(ssrfRes.status, 400);

    assert.equal(cloudinaryCalls, 3);
    assert.ok(destroyCalls >= 1);
  } finally {
    globalThis.fetch = origFetch;
    await new Promise<void>((resolve) => server.close(() => resolve()));
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    clearCloudinaryConfigCache();
  }
});

