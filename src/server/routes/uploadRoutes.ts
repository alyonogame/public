import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import multer from 'multer';
import { isSafeExternalHttpUrl } from '../security/urlGuard';
import {
  buildCloudinaryUploadParams,
  cleanCredentialValue,
  resolveServerCloudinaryCredentials,
} from '../services/cloudinaryConfigService';

const uploadRouter = Router();

const memoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024, // 25MB max image upload
    files: 1,
  },
});

function handleOptionalMultipart(req: Request, res: Response, next: NextFunction) {
  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  if (!contentType.includes('multipart/form-data')) {
    return next();
  }
  memoryUpload.single('file')(req, res, (err: any) => {
    if (err) {
      return res.status(400).json({
        status: 'ERROR',
        error: err.message || 'Invalid multipart image upload',
      });
    }
    next();
  });
}

async function postToCloudinary(
  cloudName: string,
  formData: FormData,
  timeoutMs = 20000
): Promise<{ ok: boolean; status: number; data: any; errorMessage?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const cRes = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
      {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      }
    );
    const rawText = await cRes.text();
    let cData: any = {};
    try {
      cData = rawText ? JSON.parse(rawText) : {};
    } catch {
      cData = { error: { message: rawText ? rawText.slice(0, 200) : `HTTP ${cRes.status}` } };
    }
    if (!cRes.ok || !cData?.secure_url) {
      return {
        ok: false,
        status: cRes.status || 500,
        data: cData,
        errorMessage: cData?.error?.message || `Cloudinary returned HTTP ${cRes.status}`,
      };
    }
    return { ok: true, status: cRes.status, data: cData };
  } catch (err: any) {
    const isAbort = err?.name === 'AbortError';
    return {
      ok: false,
      status: 504,
      data: null,
      errorMessage: isAbort ? 'Cloudinary upload timed out' : (err?.message || 'Network error reaching Cloudinary'),
    };
  } finally {
    clearTimeout(timer);
  }
}

async function cleanupTestAsset(
  cloudName: string,
  apiKey: string,
  apiSecret: string,
  publicId: string
): Promise<void> {
  if (!cloudName || !apiKey || !apiSecret || !publicId) return;
  try {
    const timestamp = Math.round(Date.now() / 1000);
    const strToSign = `public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto.createHash('sha1').update(strToSign).digest('hex');
    const body = new URLSearchParams({
      public_id: publicId,
      api_key: apiKey,
      timestamp: String(timestamp),
      signature,
    });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/destroy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  } catch {
    // Cleanup failure is non-fatal
  }
}

function appendCloudinaryAuthToForm(
  formData: FormData,
  params: NonNullable<ReturnType<typeof buildCloudinaryUploadParams>>
) {
  if (params.mode === 'signed') {
    formData.append('api_key', params.apiKey);
    formData.append('timestamp', String(params.timestamp));
    formData.append('signature', params.signature);
    if (params.folder) {
      formData.append('folder', params.folder);
    }
  } else {
    formData.append('upload_preset', params.uploadPreset);
    if (params.folder) {
      formData.append('folder', params.folder);
    }
  }
}

// Generate server-signed (or configured unsigned) parameters for fast direct client-side Cloudinary upload
uploadRouter.get('/api/v1/admin/upload/signature', async (_req, res) => {
  try {
    const creds = await resolveServerCloudinaryCredentials();
    const params = buildCloudinaryUploadParams(creds);
    if (!params) {
      return res.status(503).json({
        status: 'ERROR',
        error: 'Cloudinary credentials are not configured on the server or in Admin Settings.',
      });
    }

    if (params.mode === 'signed') {
      return res.json({
        status: 'OK',
        success: true,
        mode: 'signed',
        source: creds.source,
        cloud_name: params.cloudName,
        api_key: params.apiKey,
        timestamp: params.timestamp,
        signature: params.signature,
        folder: params.folder,
      });
    }

    return res.json({
      status: 'OK',
      success: true,
      mode: 'unsigned',
      source: creds.source,
      cloud_name: params.cloudName,
      upload_preset: params.uploadPreset,
      folder: params.folder,
    });
  } catch (err: any) {
    res.status(500).json({ status: 'ERROR', error: err.message || 'Failed to generate upload signature' });
  }
});

// End-to-end connection verification (supports both unsaved form credentials and saved env/Firebase credentials)
uploadRouter.post('/api/v1/admin/upload/test', async (req, res) => {
  try {
    const body = req.body || {};
    const overrideCloud = cleanCredentialValue(body.cloud_name);
    const overrideKey = cleanCredentialValue(body.api_key);
    const overrideSecret = cleanCredentialValue(body.api_secret);
    const overridePreset = cleanCredentialValue(body.upload_preset);

    const hasOverride = Boolean(
      overrideCloud && ((overrideKey && overrideSecret) || overridePreset)
    );

    const creds = await resolveServerCloudinaryCredentials(
      hasOverride
        ? {
            cloudName: overrideCloud,
            apiKey: overrideKey,
            apiSecret: overrideSecret,
            uploadPreset: overridePreset,
          }
        : null
    );

    const params = buildCloudinaryUploadParams(creds);
    if (!params) {
      return res.status(400).json({
        status: 'ERROR',
        success: false,
        error:
          'No valid Cloudinary credentials found. Enter Cloud Name + API Key & Secret (or an Unsigned Upload Preset), or configure CLOUDINARY_* environment variables.',
      });
    }

    // 1x1 transparent PNG buffer
    const tinyPng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
      'base64'
    );
    const fileBlob = new Blob([tinyPng], { type: 'image/png' });

    const formData = new FormData();
    formData.append('file', fileBlob, 'connection_test.png');
    appendCloudinaryAuthToForm(formData, params);

    const result = await postToCloudinary(params.cloudName, formData, 15000);
    if (!result.ok) {
      return res.status(result.status >= 400 && result.status < 600 ? result.status : 500).json({
        status: 'ERROR',
        success: false,
        cloud_name: params.cloudName,
        mode: params.mode,
        source: creds.source,
        error: result.errorMessage || 'Cloudinary connection test failed',
      });
    }

    if (params.mode === 'signed' && result.data?.public_id && creds.apiKey && creds.apiSecret) {
      void cleanupTestAsset(params.cloudName, creds.apiKey, creds.apiSecret, String(result.data.public_id));
    }

    return res.json({
      status: 'OK',
      success: true,
      cloud_name: params.cloudName,
      mode: params.mode,
      source: creds.source,
      message: `Connected to Cloudinary cloud "${params.cloudName}" via ${params.mode === 'signed' ? 'Signed API' : `Unsigned Preset (${params.uploadPreset})`} (${creds.source === 'env' ? 'Environment Variables' : 'Saved Settings'}).`,
    });
  } catch (err: any) {
    return res.status(500).json({
      status: 'ERROR',
      success: false,
      error: err?.message || 'Cloudinary connection test failed',
    });
  }
});

// Direct server-side upload proxy to Cloudinary (accepts multipart/form-data file, Base64 data URI, or safe external URL)
uploadRouter.post('/api/v1/admin/upload', handleOptionalMultipart, async (req, res) => {
  try {
    const creds = await resolveServerCloudinaryCredentials();
    const params = buildCloudinaryUploadParams(creds);
    if (!params) {
      return res.status(503).json({
        status: 'ERROR',
        error: 'Cloudinary credentials are not configured on the server or in Admin Settings.',
      });
    }

    const body = req.body || {};
    const uploadedFile = (req as any).file as Express.Multer.File | undefined;

    if (uploadedFile && uploadedFile.buffer && uploadedFile.buffer.length > 0) {
      const mimeType = uploadedFile.mimetype && uploadedFile.mimetype.startsWith('image/')
        ? uploadedFile.mimetype
        : 'image/webp';
      const fileBlob = new Blob([new Uint8Array(uploadedFile.buffer)], { type: mimeType });
      const fileName = uploadedFile.originalname || `upload_${Date.now()}.webp`;

      const formData = new FormData();
      formData.append('file', fileBlob, fileName);
      appendCloudinaryAuthToForm(formData, params);

      const result = await postToCloudinary(params.cloudName, formData);
      if (!result.ok) {
        return res.status(result.status).json({
          status: 'ERROR',
          error: result.errorMessage || 'Cloudinary upload failed',
        });
      }

      return res.json({
        status: 'OK',
        success: true,
        secure_url: result.data.secure_url,
        url: result.data.secure_url,
        width: result.data.width,
        height: result.data.height,
        format: result.data.format,
        bytes: result.data.bytes,
      });
    }

    const imagePayload = body.image_base64 || body.file || body.image_url || body.url;
    if (!imagePayload || typeof imagePayload !== 'string') {
      return res.status(400).json({ status: 'ERROR', error: 'Missing image data payload' });
    }

    const trimmedPayload = imagePayload.trim();

    if (/^https?:\/\//i.test(trimmedPayload)) {
      if (!isSafeExternalHttpUrl(trimmedPayload)) {
        return res.status(400).json({ status: 'ERROR', error: 'Invalid or restricted external image URL' });
      }
      const formData = new FormData();
      formData.append('file', trimmedPayload);
      appendCloudinaryAuthToForm(formData, params);

      const result = await postToCloudinary(params.cloudName, formData);
      if (!result.ok) {
        return res.status(result.status).json({
          status: 'ERROR',
          error: result.errorMessage || 'Cloudinary URL upload failed',
        });
      }

      return res.json({
        status: 'OK',
        success: true,
        secure_url: result.data.secure_url,
        url: result.data.secure_url,
        width: result.data.width,
        height: result.data.height,
        format: result.data.format,
        bytes: result.data.bytes,
      });
    }

    const dataMatch = trimmedPayload.match(/^data:image\/([a-zA-Z0-9.+_-]+)(?:;[^;,]+)*;base64,(.+)$/);
    if (!dataMatch) {
      return res.status(400).json({
        status: 'ERROR',
        error: 'Unsupported image payload format. Please upload an image file or valid image URL.',
      });
    }

    const rawSubtype = dataMatch[1].toLowerCase();
    const ext = rawSubtype === 'jpeg' ? 'jpg' : rawSubtype.split('+')[0].replace(/[^a-z0-9]/g, '') || 'png';
    const buffer = Buffer.from(dataMatch[2], 'base64');
    if (buffer.length === 0) {
      return res.status(400).json({ status: 'ERROR', error: 'Decoded image payload is empty' });
    }
    const fileBlob = new Blob([buffer], { type: `image/${rawSubtype}` });
    const fileName = `upload_${Date.now()}.${ext}`;

    const formData = new FormData();
    formData.append('file', fileBlob, fileName);
    appendCloudinaryAuthToForm(formData, params);

    const result = await postToCloudinary(params.cloudName, formData);
    if (!result.ok) {
      return res.status(result.status).json({
        status: 'ERROR',
        error: result.errorMessage || 'Cloudinary upload failed',
      });
    }

    return res.json({
      status: 'OK',
      success: true,
      secure_url: result.data.secure_url,
      url: result.data.secure_url,
      width: result.data.width,
      height: result.data.height,
      format: result.data.format,
      bytes: result.data.bytes,
    });
  } catch (err: any) {
    console.error('[UploadRouter] Error processing upload:', err);
    return res.status(500).json({
      status: 'ERROR',
      error: err.message || 'Server error processing upload',
    });
  }
});

export default uploadRouter;
