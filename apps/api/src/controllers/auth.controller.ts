import type { Request, Response } from 'express';
import { authService } from '../services/auth.service.js';
import {
  clearAuthCookies,
  REFRESH_COOKIE_NAME,
  setAuthCookies,
} from '../utils/tokens.js';

export const authController = {
  async register(req: Request, res: Response) {
    const body = req.validated!.body as {
      name: string;
      email: string;
      password: string;
    };
    const result = await authService.register(body, {
      userAgent: req.header('user-agent'),
      ip: req.ip,
      requestId: req.requestId,
    });
    setAuthCookies(res, result.accessToken, result.refreshToken);
    res.status(201).json({
      data: { user: result.user },
      requestId: req.requestId,
    });
  },

  async login(req: Request, res: Response) {
    const body = req.validated!.body as { email: string; password: string };
    const result = await authService.login(body, {
      userAgent: req.header('user-agent'),
      ip: req.ip,
      requestId: req.requestId,
    });
    setAuthCookies(res, result.accessToken, result.refreshToken);
    res.status(200).json({
      data: { user: result.user },
      requestId: req.requestId,
    });
  },

  async refresh(req: Request, res: Response) {
    try {
      const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
      const result = await authService.refresh(rawToken, {
        userAgent: req.header('user-agent'),
        ip: req.ip,
        requestId: req.requestId,
      });
      setAuthCookies(res, result.accessToken, result.refreshToken);
      res.status(200).json({
        data: { user: result.user },
        requestId: req.requestId,
      });
    } catch (err) {
      clearAuthCookies(res);
      throw err;
    }
  },

  async logout(req: Request, res: Response) {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    await authService.logout(rawToken);
    clearAuthCookies(res);
    res.status(204).send();
  },

  async me(req: Request, res: Response) {
    const user = await authService.getMe(req.auth!.userId);
    res.status(200).json({ data: { user }, requestId: req.requestId });
  },

  async updateMe(req: Request, res: Response) {
    const body = req.validated!.body as { name?: string; avatar?: string | null };
    const user = await authService.updateProfile(req.auth!.userId, body);
    res.status(200).json({ data: { user }, requestId: req.requestId });
  },

  async changePassword(req: Request, res: Response) {
    const body = req.validated!.body as {
      currentPassword: string;
      newPassword: string;
    };
    const result = await authService.changePassword(req.auth!.userId, body, {
      userAgent: req.header('user-agent'),
      ip: req.ip,
      requestId: req.requestId,
    });
    setAuthCookies(res, result.accessToken, result.refreshToken);
    res.status(200).json({
      data: { user: result.user, message: 'Password updated successfully' },
      requestId: req.requestId,
    });
  },
};
