import { Router } from 'express';
import { fetchAdminReportsList, submitLiveReport } from '../../lib/communityFirebase';
import { validateContactSubmission } from '../../lib/contactUtils';
import { resolveExpressClientIp } from './securityRoutes';

export const reportRouter = Router();

const REPORT_RATE_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const REPORT_RATE_MAX_REQUESTS = 5;
const reportRateTracker = new Map<string, number[]>();

function isReportRateLimited(ipKey: string): boolean {
  const now = Date.now();
  if (reportRateTracker.size > 2000) {
    for (const [k, timestamps] of reportRateTracker.entries()) {
      const active = timestamps.filter((t) => now - t < REPORT_RATE_WINDOW_MS);
      if (active.length === 0) reportRateTracker.delete(k);
      else reportRateTracker.set(k, active);
    }
  }
  const existing = (reportRateTracker.get(ipKey) || []).filter((t) => now - t < REPORT_RATE_WINDOW_MS);
  if (existing.length >= REPORT_RATE_MAX_REQUESTS) {
    reportRateTracker.set(ipKey, existing);
    return true;
  }
  existing.push(now);
  reportRateTracker.set(ipKey, existing);
  return false;
}

reportRouter.post('/api/v1/public/reports', async (req, res) => {
  try {
    const headerMap: Record<string, string | undefined> = {};
    for (const [k, v] of Object.entries(req.headers)) {
      headerMap[k.toLowerCase()] = Array.isArray(v) ? v.join(', ') : v;
    }
    const rawIp = String(resolveExpressClientIp(req, headerMap) || 'unknown').trim().slice(0, 80);

    if (isReportRateLimited(rawIp)) {
      return res.status(429).json({
        success: false,
        error: 'Too many reports submitted. Please wait a few minutes before trying again.'
      });
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const targetId = String(body.targetId || body.appId || body.reviewId || '').trim().slice(0, 140);
    const reason = String(body.reason || body.category || '').trim().slice(0, 200);
    if (!targetId || !reason) {
      return res.status(400).json({ success: false, error: 'Target ID and reason are required.' });
    }
    const cleanPayload = {
      type: body.type === 'review_flag' ? 'review_flag' : 'app_flag',
      targetId,
      appId: String(body.appId || targetId).trim().slice(0, 140),
      appName: String(body.appName || '').trim().slice(0, 160),
      reviewId: body.reviewId ? String(body.reviewId).trim().slice(0, 140) : undefined,
      reason,
      details: String(body.details || body.description || '').trim().slice(0, 1500),
      reporterEmail: body.reporterEmail ? String(body.reporterEmail).trim().slice(0, 160) : undefined
    };
    const success = await submitLiveReport(cleanPayload as any);
    res.json({ success });
  } catch (e: any) {
    res.status(500).json({ success: false, error: e?.message || 'Error submitting report' });
  }
});

reportRouter.post('/api/v1/public/contact', async (req, res) => {
  try {
    const headerMap: Record<string, string | undefined> = {};
    for (const [k, v] of Object.entries(req.headers)) {
      headerMap[k.toLowerCase()] = Array.isArray(v) ? v.join(', ') : v;
    }
    const rawIp = String(resolveExpressClientIp(req, headerMap) || 'unknown').trim().slice(0, 80);

    if (isReportRateLimited(rawIp)) {
      return res.status(429).json({
        success: false,
        error: 'Too many submissions. Please wait a few minutes before trying again.',
      });
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const validation = validateContactSubmission({
      name: body.name ?? body.username,
      email: body.email,
      category: body.category,
      targetUrl: body.targetUrl ?? body.target_url,
      message: body.message ?? body.comment,
    });

    if ('error' in validation) {
      return res.status(400).json({ success: false, error: validation.error });
    }

    const { name, email, category, targetUrl, message } = validation.data;
    const composedDetails = [
      `Name: ${name}`,
      `Email: ${email}`,
      targetUrl ? `Target Page URL: ${targetUrl}` : '',
      `Message: ${message}`,
    ]
      .filter(Boolean)
      .join('\n');

    const success = await submitLiveReport({
      type: 'app_flag',
      targetId: 'contact-us',
      appId: 'contact-us',
      appName: category,
      reason: category,
      details: composedDetails,
      description: composedDetails,
      reporterEmail: email,
    } as any);

    res.json({ success: true, persisted: Boolean(success) });
  } catch (e: any) {
    res.status(500).json({ success: false, error: e?.message || 'Error submitting contact request' });
  }
});

reportRouter.get('/api/v1/admin/reports', async (req, res) => {
  try {
    const result = await fetchAdminReportsList({
      status: req.query.status as string,
      type: req.query.type as string,
      appId: req.query.appId as string,
      search: req.query.search as string,
      limit: Math.min(100, Math.max(1, Number(req.query.limit) || 20))
    });
    res.json(result);
  } catch (_e: any) {
    res.json({ reports: [], totalCount: 0 });
  }
});
