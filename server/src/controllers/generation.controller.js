import mongoose from 'mongoose';
import { Generation } from '../models/index.js';
import {
  createGenerationJob,
  runPreviewGeneration,
} from '../services/generation.service.js';
import { decryptToken } from '../utils/crypto.js';
import { jobBus } from '../utils/sse.js';
import { ApiError, ok } from '../utils/errors.js';

export async function startGeneration(req, res, next) {
  try {
    const { username } = req.body;
    const userToken = req.user.githubToken
      ? decryptToken(req.user.githubToken)
      : '';

    const job = await createGenerationJob({
      userId: req.user.id,
      username,
      userToken,
    });

    return ok(
      res,
      { jobId: String(job.id), status: job.status, username: job.username },
      'Generation started.',
      202
    );
  } catch (err) {
    next(err);
  }
}

export async function streamGeneration(req, res, next) {
  try {
    const { jobId } = req.params;
    const job = mongoose.isValidObjectId(jobId)
      ? await Generation.findById(jobId).lean()
      : null;
    if (!job) {
      throw new ApiError(404, 'JOB_NOT_FOUND', 'Generation job not found.');
    }
    if (job.userId && String(job.userId) !== String(req.user.id) && req.user.role !== 'ADMIN') {
      throw new ApiError(403, 'FORBIDDEN', 'You cannot access this generation job.');
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const writeEvent = (event, data) => {
      res.write(`event: ${event}\n`);
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    // If job already finished (e.g. serverless or completed fast), replay persisted state immediately
    if (job.status === 'COMPLETED' || job.status === 'FAILED') {
      const steps = Array.isArray(job.steps) ? job.steps : [];
      for (const s of steps) {
        writeEvent('step', s);
      }
      if (job.status === 'COMPLETED') {
        writeEvent('complete', {
          portfolioId: job.portfolioId ? String(job.portfolioId) : null,
          githubCalls: job.githubCalls,
          cacheHits: job.cacheHits,
          aiTokens: job.aiTokens,
        });
      } else {
        writeEvent('error', {
          code: job.errorCode || 'GENERATION_FAILED',
          message: job.errorMessage || 'Generation failed.',
        });
      }
      return res.end();
    }

    // Replay buffered live events if any
    const history = jobBus.getHistory(jobId);
    for (const item of history) {
      writeEvent(item.event, item.data);
      if (item.event === 'complete' || item.event === 'error') {
        return res.end();
      }
    }

    let closed = false;
    const onBusEvent = (entry) => {
      if (closed) return;
      writeEvent(entry.event, entry.data);
      if (entry.event === 'complete' || entry.event === 'error') {
        cleanup();
        res.end();
      }
    };

    // Fallback DB polling for multi-instance / serverless continuity
    const pollInterval = setInterval(async () => {
      if (closed) return;
      const fresh = await Generation.findById(jobId).lean().catch(() => null);
      if (!fresh) return;
      if (fresh.status === 'COMPLETED') {
        writeEvent('complete', {
          portfolioId: fresh.portfolioId ? String(fresh.portfolioId) : null,
          githubCalls: fresh.githubCalls,
          cacheHits: fresh.cacheHits,
          aiTokens: fresh.aiTokens,
        });
        cleanup();
        res.end();
      } else if (fresh.status === 'FAILED') {
        writeEvent('error', {
          code: fresh.errorCode || 'GENERATION_FAILED',
          message: fresh.errorMessage || 'Generation failed.',
        });
        cleanup();
        res.end();
      }
    }, 1000);

    const cleanup = () => {
      closed = true;
      jobBus.off(jobId, onBusEvent);
      clearInterval(pollInterval);
    };

    jobBus.on(jobId, onBusEvent);
    req.on('close', cleanup);
  } catch (err) {
    next(err);
  }
}

export async function previewGeneration(req, res, next) {
  try {
    const { username } = req.body;
    const preview = await runPreviewGeneration(username);
    return ok(res, preview, 'Preview generated.');
  } catch (err) {
    next(err);
  }
}
