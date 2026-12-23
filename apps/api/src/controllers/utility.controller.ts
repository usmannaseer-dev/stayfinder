import type { Request, Response } from 'express';
import { geocodeService } from '../services/geocode.service.js';
import { getStorageProvider } from '../services/storage.service.js';

export const utilityController = {
  async geocode(req: Request, res: Response) {
    const body = req.validated!.body as { address: string; city: string };
    const result = await geocodeService.geocodePakistanAddress(
      body.address,
      body.city
    );
    res.status(200).json({ data: result, requestId: req.requestId });
  },

  uploadSignature(req: Request, res: Response) {
    const body = req.validated!.body as { mimeType: string; fileSize: number };
    const signature = getStorageProvider().createSignedUpload(
      req.auth!.userId,
      body.mimeType,
      body.fileSize
    );
    res.status(200).json({ data: signature, requestId: req.requestId });
  },
};
