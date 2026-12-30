import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { authService } from '@/services/auth.service';
import { asyncWrapper } from '@/utils/async.wrapper';
import { ResponseHelper } from '@/utils/response.helper';
import {
  AUTH_COOKIE_NAME,
  getAuthCookieOptions,
} from '@/middleware/auth.middleware';
import { AuthenticatedRequest } from '@/types';
import { LoginDto, RegisterDto, UpdateProfileDto } from '@/validators/auth.validator';

export const register = asyncWrapper(async (req: Request, res: Response) => {
  const dto = req.body as RegisterDto;
  const { user, token } = await authService.register(dto);

  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
  ResponseHelper.created(res, { user }, 'Account created successfully');
});

export const login = asyncWrapper(async (req: Request, res: Response) => {
  const dto = req.body as LoginDto;
  const { user, token } = await authService.login(dto);

  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
  ResponseHelper.success(res, { user }, 'Logged in successfully', StatusCodes.OK);
});

export const logout = (_req: Request, res: Response): void => {
  const cookieOptions = getAuthCookieOptions();
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: cookieOptions.httpOnly,
    sameSite: cookieOptions.sameSite,
    secure: cookieOptions.secure,
    path: cookieOptions.path,
  });
  ResponseHelper.success(res, null, 'Logged out successfully', StatusCodes.OK);
};

export const getMe = asyncWrapper(async (req: Request, res: Response) => {
  const userId = (req as AuthenticatedRequest).user!.id;
  const user = await authService.getMe(userId);
  ResponseHelper.success(res, { user }, 'Profile fetched successfully');
});

export const updateProfile = asyncWrapper(async (req: Request, res: Response) => {
  const userId = (req as AuthenticatedRequest).user!.id;
  const dto = req.body as UpdateProfileDto;
  const user = await authService.updateProfile(userId, dto);
  ResponseHelper.success(res, { user }, 'Profile updated successfully');
});
