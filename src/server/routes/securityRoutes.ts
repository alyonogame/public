import express from 'express';
import {
  handleSessionInit,
  handleSessionClearance,
  timingSafeEqualStr,
  type GateRequestContext,
} from '../security/gateCore.js';
import { HARD_RESPONSE_STATUS, HARD_RESPONSE_BODY } from '../../lib/gateConfig.js';

export const securityRouter = express.Router();

/**
 * Resolves the real client IP without allowing unauthenticated CF-Connecting-IP spoofing.
 * - If X_CF_AUTH_SECRET is configured, CF-Connecting-IP is trusted ONLY when X-CF-Auth matches in constant time.
 * - If X_CF_AUTH_SECRET is not configured, CF-Connecting-IP is trusted ONLY when a valid Cloudflare CF-Ray header is present.
 * - Otherwise uses Express req.ip / socket remoteAddress (which respects Express's configured trust proxy).
 */
export function resolveExpressClientIp(
  req: Pick<express.Request, 'ip' | 'socket'>,
  headers: Record<string, string | undefined>,
  env: Record<string, string | undefined> = process.env as Record<string, string | undefined>
): string {
  const expectedCfAuth = (env.X_CF_AUTH_SECRET || '').trim();
  const providedCfAuth = (headers['x-cf-auth'] || '').trim();
  const cfConnectingIp = (headers['cf-connecting-ip'] || '').split(',')[0].trim();
  const cfRay = (headers['cf-ray'] || '').trim();

  const canTrustCfIp = expectedCfAuth
    ? Boolean(cfConnectingIp && providedCfAuth && timingSafeEqualStr(providedCfAuth, expectedCfAuth))
    : Boolean(cfConnectingIp && /^[0-9a-f]{16}(?:-[A-Z]{3})?$/i.test(cfRay));

  if (canTrustCfIp) {
    return cfConnectingIp;
  }

  return req.ip || req.socket?.remoteAddress || '0.0.0.0';
}

export function buildExpressGateContext(
  req: express.Request,
  env: Record<string, string | undefined> = process.env as Record<string, string | undefined>
): GateRequestContext {
  const headers: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(req.headers)) {
    headers[k.toLowerCase()] = Array.isArray(v) ? v.join(', ') : v;
  }
  const rawBody =
    typeof req.body === 'string'
      ? req.body
      : req.body && typeof req.body === 'object'
        ? JSON.stringify(req.body)
        : '';
  const ip = resolveExpressClientIp(req, headers, env);

  return {
    method: req.method,
    path: req.path,
    headers,
    rawBody,
    ip,
    adapter: 'express',
    env,
  };
}

securityRouter.all('/api/v1/app/session-init', async (req, res) => {
  const result = await handleSessionInit(buildExpressGateContext(req));
  res.status(result.status).set(result.headers).send(result.body);
});

securityRouter.all('/api/v1/app/session-clearance', async (req, res) => {
  const result = await handleSessionClearance(buildExpressGateContext(req));
  res.status(result.status).set(result.headers).send(result.body);
});

// Return identical 404 Not Found with full isolation headers for removed legacy routes
securityRouter.all(
  [
    '/api/v1/public/secure-link',
    '/api/v1/public/resolve-link',
    '/api/v1/public/get-link',
    '/api/v1/app/*',
  ],
  (_req, res) => {
    res
      .status(HARD_RESPONSE_STATUS)
      .set({
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate, private, max-age=0',
        'CDN-Cache-Control': 'no-store, private',
        'Cloudflare-CDN-Cache-Control': 'no-store, private',
        'Referrer-Policy': 'no-referrer',
        'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
      })
      .send(HARD_RESPONSE_BODY);
  }
);
