import type { Request, Response } from 'express';
import type { BookingStatus } from '@stayfinder/shared';
import { bookingService } from '../services/booking.service.js';

export const bookingController = {
  async create(req: Request, res: Response) {
    const body = req.validated!.body as {
      listingId: string;
      checkIn: string;
      checkOut: string;
      guestCount: number;
      guestNote?: string;
    };
    const idempotencyKey = req.header('idempotency-key')?.trim() || undefined;
    const { booking, replayed } = await bookingService.createBookingRequest(
      req.auth!.userId,
      body,
      idempotencyKey
    );
    if (replayed) {
      res.setHeader('Idempotent-Replayed', 'true');
    }
    res.status(replayed ? 200 : 201).json({ data: booking, requestId: req.requestId });
  },

  async listMine(req: Request, res: Response) {
    const query = req.validated!.query as {
      as: 'guest' | 'host';
      status?: BookingStatus;
      page: number;
      limit: number;
    };
    const result = await bookingService.listForUser(
      req.auth!.userId,
      query.as,
      query.status,
      query.page,
      query.limit
    );
    res.status(200).json({
      data: result.items,
      meta: result.meta,
      requestId: req.requestId,
    });
  },

  async getOne(req: Request, res: Response) {
    const booking = await bookingService.getById(String(req.params.id), req.auth!);
    res.status(200).json({ data: booking, requestId: req.requestId });
  },

  async confirm(req: Request, res: Response) {
    const body = (req.validated?.body || {}) as { note?: string };
    const booking = await bookingService.confirmBooking(
      String(req.params.id),
      req.auth!,
      body.note || '',
      req.requestId
    );
    res.status(200).json({ data: booking, requestId: req.requestId });
  },

  async decline(req: Request, res: Response) {
    const body = (req.validated?.body || {}) as { note?: string };
    const booking = await bookingService.declineBooking(
      String(req.params.id),
      req.auth!,
      body.note || '',
      req.requestId
    );
    res.status(200).json({ data: booking, requestId: req.requestId });
  },

  async cancel(req: Request, res: Response) {
    const body = (req.validated?.body || {}) as { note?: string };
    const booking = await bookingService.cancelBooking(
      String(req.params.id),
      req.auth!,
      body.note || '',
      req.requestId
    );
    res.status(200).json({ data: booking, requestId: req.requestId });
  },

  async complete(req: Request, res: Response) {
    const booking = await bookingService.completeBooking(
      String(req.params.id),
      req.auth!,
      req.requestId
    );
    res.status(200).json({ data: booking, requestId: req.requestId });
  },
};
