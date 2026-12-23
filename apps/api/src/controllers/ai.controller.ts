import type { Request, Response } from 'express';
import { aiService } from '../services/ai.service.js';
import type { ListingWriterFacts } from '../ai/workflows/listingWriter.workflow.js';

export const aiController = {
  async chat(req: Request, res: Response) {
    const body = req.validated!.body as {
      agent: 'search_concierge' | 'help_assistant';
      message: string;
      sessionId?: string;
    };
    const result = await aiService.runChat(
      {
        userId: req.auth!.userId,
        role: req.auth!.role,
        requestId: req.requestId,
      },
      body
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

  async listSessions(req: Request, res: Response) {
    const sessions = await aiService.listSessions(req.auth!.userId);
    res.status(200).json({ data: sessions, requestId: req.requestId });
  },

  async deleteSession(req: Request, res: Response) {
    await aiService.deleteSession(String(req.params.id), req.auth!.userId);
    res.status(204).send();
  },
};
