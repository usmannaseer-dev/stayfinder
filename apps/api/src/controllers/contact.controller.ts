import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { ContactMessageModel } from '../models/ContactMessage.model.js';
import { hashIp } from '../utils/tokens.js';

export const contactController = {
  async submit(req: Request, res: Response) {
    const body = req.validated!.body as {
      name: string;
      email: string;
      category: 'general' | 'booking_help' | 'hosting' | 'safety_report' | 'feedback';
      subject: string;
      message: string;
    };

    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const referenceCode = `SF-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const doc = await ContactMessageModel.create({
      referenceCode,
      user: req.auth?.userId ?? null,
      name: body.name,
      email: body.email,
      category: body.category,
      subject: body.subject,
      message: body.message,
      status: 'received',
      ipHash: hashIp(ip),
    });

    res.status(201).json({
      data: {
        id: doc._id.toString(),
        referenceCode: doc.referenceCode,
        status: doc.status,
        createdAt: doc.createdAt.toISOString(),
      },
      requestId: req.requestId,
    });
  },

  async listAdmin(req: Request, res: Response) {
    const items = await ContactMessageModel.find({})
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    res.status(200).json({
      data: items.map((m) => ({
        id: m._id.toString(),
        referenceCode: m.referenceCode,
        name: m.name,
        email: m.email,
        category: m.category,
        subject: m.subject,
        message: m.message,
        status: m.status,
        createdAt: new Date(m.createdAt).toISOString(),
      })),
      requestId: req.requestId,
    });
  },
};
