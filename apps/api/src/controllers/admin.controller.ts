import type { Request, Response } from 'express';
import type { ListingStatus, UserRole } from '@stayfinder/shared';
import { adminService } from '../services/admin.service.js';

export const adminController = {
  async stats(req: Request, res: Response) {
    const data = await adminService.getStats();
    res.status(200).json({ data, requestId: req.requestId });
  },

  async listUsers(req: Request, res: Response) {
    const query = req.validated!.query as {
      q?: string;
      role?: UserRole;
      isBlocked?: boolean;
      page: number;
      limit: number;
    };
    const result = await adminService.listUsers(query);
    res.status(200).json({
      data: result.items,
      meta: result.meta,
      requestId: req.requestId,
    });
  },

  async blockUser(req: Request, res: Response) {
    const body = req.validated!.body as { isBlocked: boolean; reason?: string };
    const user = await adminService.setUserBlocked(
      String(req.params.id),
      req.auth!.userId,
      body,
      req.requestId
    );
    res.status(200).json({ data: user, requestId: req.requestId });
  },

  async listListings(req: Request, res: Response) {
    const query = req.validated!.query as {
      status?: ListingStatus;
      city?: string;
      q?: string;
      page: number;
      limit: number;
    };
    const result = await adminService.listListings(query);
    res.status(200).json({
      data: result.items,
      meta: result.meta,
      requestId: req.requestId,
    });
  },

  async approveListing(req: Request, res: Response) {
    const listing = await adminService.approveListing(
      String(req.params.id),
      req.auth!.userId,
      req.requestId
    );
    res.status(200).json({ data: listing, requestId: req.requestId });
  },

  async rejectListing(req: Request, res: Response) {
    const body = req.validated!.body as { reason: string };
    const listing = await adminService.rejectListing(
      String(req.params.id),
      req.auth!.userId,
      body.reason,
      req.requestId
    );
    res.status(200).json({ data: listing, requestId: req.requestId });
  },

  async listBookings(req: Request, res: Response) {
    const page = Number(req.query.page || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 20)));
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const result = await adminService.listBookings({
      status,
      page: Number.isFinite(page) && page >= 1 ? page : 1,
      limit: Number.isFinite(limit) ? limit : 20,
    });
    res.status(200).json({
      data: result.items,
      meta: result.meta,
      requestId: req.requestId,
    });
  },

  async listAuditLogs(req: Request, res: Response) {
    const page = Number(req.query.page || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 25)));
    const result = await adminService.listAuditLogs(
      Number.isFinite(page) && page >= 1 ? page : 1,
      Number.isFinite(limit) ? limit : 25
    );
    res.status(200).json({
      data: result.items,
      meta: result.meta,
      requestId: req.requestId,
    });
  },
};
