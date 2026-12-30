import { CookieOptions, NextFunction, Request, Response } from 'express';
import { UserRole } from '@prisma/client';
import { config } from '@/config';
import { userRepository } from '@/repositories/user.repository';
import { verifyAccessToken } from '@/services/auth.service';
import { AuthenticatedRequest } from '@/types';
import { AppError } from '@/utils/app.error';

export const AUTH_COOKIE_NAME = 'saanjh_token';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function getAuthCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: config.cookie.sameSite,
    secure: config.cookie.secure,
    path: '/',
    maxAge: SEVEN_DAYS_MS,
  };
}

function extractToken(req: Request): string | null {
  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.length > 0) {
    return cookieToken;
  }

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    return bearer.length > 0 ? bearer : null;
  }

  return null;
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractToken(req);
    if (!token) {
      throw AppError.unauthorized('Authentication required.');
    }

    const payload = verifyAccessToken(token);
    const user = await userRepository.findById(payload.sub);

    if (!user) {
      throw AppError.unauthorized('User account not found.');
    }

    if (!user.isActive) {
      throw AppError.forbidden('Your account has been deactivated.');
    }

    (req as AuthenticatedRequest).user = {
      id: user.id,
      email: user.email,
      role: user.role,
    };

    next();
  } catch (err) {
    next(err);
  }
}

export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractToken(req);
    if (!token) {
      next();
      return;
    }

    const payload = verifyAccessToken(token);
    const user = await userRepository.findById(payload.sub);

    if (user && user.isActive) {
      (req as AuthenticatedRequest).user = {
        id: user.id,
        email: user.email,
        role: user.role,
      };
    }
  } catch {
    // Ignore invalid/expired optional tokens so guest previews stay accessible
  }

  next();
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const authReq = req as AuthenticatedRequest;

    if (!authReq.user) {
      next(AppError.unauthorized('Authentication required.'));
      return;
    }

    if (!allowedRoles.includes(authReq.user.role as UserRole)) {
      next(AppError.forbidden('You do not have permission to perform this action.'));
      return;
    }

    next();
  };
}
