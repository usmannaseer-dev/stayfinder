import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { CONCIERGE_SUGGESTED_QUESTIONS } from '@stayfinder/shared';
import { getEnv } from '../config/env.js';
import { aiService } from '../services/ai.service.js';
import type { ConciergeListingContext } from '../ai/workflows/concierge.workflow.js';
import type { ListingWriterFacts } from '../ai/workflows/listingWriter.workflow.js';
import { UnauthorizedError } from '../utils/errors.js';
import { hashIp, sha256Hex } from '../utils/tokens.js';

const ANON_CHAT_COOKIE = 'sf_chat_anon';
const ANON_COOKIE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function ensureAnonSessionHash(req: Request, res: Response, createIfMissing: boolean): string | undefined {
  const existing = req.cookies?.[ANON_CHAT_COOKIE];
  if (typeof existing === 'string' && existing.length >= 24) {
    return sha256Hex(existing);
  }
  if (!createIfMissing) return undefined;

  const raw = crypto.randomBytes(24).toString('base64url');
  const isProd = getEnv().NODE_ENV === 'production';
  res.cookie(ANON_CHAT_COOKIE, raw, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/api/v1/ai',
    maxAge: ANON_COOKIE_TTL_MS,
  });
  return sha256Hex(raw);
}

export const aiController = {
  async suggestedQuestions(req: Request, res: Response) {
    res.status(200).json({
      data: { categories: CONCIERGE_SUGGESTED_QUESTIONS },
      requestId: req.requestId,
    });
  },

  async chat(req: Request, res: Response) {
    const body = req.validated!.body as {
      agent: 'concierge' | 'search_concierge' | 'help_assistant';
      message: string;
      sessionId?: string;
      listingContext?: ConciergeListingContext;
    };

    if (body.agent === 'concierge') {
      const ip = req.ip || req.socket.remoteAddress || 'unknown';
      const anonSessionHash = req.auth
        ? undefined
        : ensureAnonSessionHash(req, res, true);

      const result = await aiService.runConciergeChat(
        {
          userId: req.auth?.userId,
          role: req.auth?.role ?? 'user',
          isAuthenticated: Boolean(req.auth?.userId),
          anonSessionHash,
          ipHash: hashIp(ip),
          requestId: req.requestId,
        },
        {
          message: body.message,
          sessionId: body.sessionId,
          listingContext: body.listingContext,
        }
      );
      return res.status(200).json({ data: result, requestId: req.requestId });
    }

    if (!req.auth) {
      throw new UnauthorizedError('Please sign in to use this AI Lab agent');
    }

    const result = await aiService.runChat(
      {
        userId: req.auth.userId,
        role: req.auth.role,
        requestId: req.requestId,
      },
      {
        agent: body.agent,
        message: body.message,
        sessionId: body.sessionId,
      }
    );
    res.status(200).json({ data: result, requestId: req.requestId });
  },

  async listingDraft(req: Request, res: Response) {
    const body = req.validated!.body as ListingWriterFacts;
    const result = await aiService.generateListingDraft(
      {
        userId: req.auth!.userId,
        role: req.auth!.role,
        requestId: req.requestId,
      },
      body
    );
    res.status(200).json({ data: result, requestId: req.requestId });
  },

  async moderate(req: Request, res: Response) {
    const body = req.validated!.body as { listingId: string };
    const result = await aiService.moderateListing(
      {
        userId: req.auth!.userId,
        role: req.auth!.role,
        requestId: req.requestId,
      },
      body.listingId
    );
    res.status(200).json({ data: result, requestId: req.requestId });
  },

  async feedback(req: Request, res: Response) {
    const body = req.validated!.body as {
      runId: string;
      rating: 'helpful' | 'unhelpful';
      comment?: string;
    };
    const result = await aiService.submitFeedback(req.auth!.userId, body);
    res.status(200).json({ data: result, requestId: req.requestId });
  },

  async usage(req: Request, res: Response) {
    const includeGlobal = req.query.scope === 'global';
    const result = await aiService.getUsage(
      req.auth!.userId,
      req.auth!.role,
      includeGlobal
    );
    res.status(200).json({ data: result, requestId: req.requestId });
  },

  async createSession(req: Request, res: Response) {
    const body = req.validated!.body as {
      agent?: 'concierge' | 'search_concierge' | 'help_assistant';
      title?: string;
    };
    const anonSessionHash = req.auth
      ? undefined
      : ensureAnonSessionHash(req, res, true);
    const session = await aiService.createSession(
      { userId: req.auth?.userId, anonSessionHash },
      body
    );
    res.status(201).json({ data: session, requestId: req.requestId });
  },

  async listSessions(req: Request, res: Response) {
    const anonSessionHash = req.auth
      ? undefined
      : ensureAnonSessionHash(req, res, false);
    const sessions = await aiService.listSessions({
      userId: req.auth?.userId,
      anonSessionHash,
    });
    res.status(200).json({ data: sessions, requestId: req.requestId });
  },

  async getSession(req: Request, res: Response) {
    const anonSessionHash = req.auth
      ? undefined
      : ensureAnonSessionHash(req, res, false);
    const session = await aiService.getSession(String(req.params.id), {
      userId: req.auth?.userId,
      anonSessionHash,
    });
    res.status(200).json({ data: session, requestId: req.requestId });
  },

  async deleteSession(req: Request, res: Response) {
    const anonSessionHash = req.auth
      ? undefined
      : ensureAnonSessionHash(req, res, false);
    await aiService.deleteSession(String(req.params.id), {
      userId: req.auth?.userId,
      anonSessionHash,
    });
    res.status(204).send();
  },

  async diagnostics(req: Request, res: Response) {
    const diag = await aiService.getRagDiagnostics();
    res.status(200).json({ data: diag, requestId: req.requestId });
  },
};
