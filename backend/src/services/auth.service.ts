import bcrypt from 'bcryptjs';
import jwt, { SignOptions } from 'jsonwebtoken';
import { User, UserRole } from '@prisma/client';
import { config } from '@/config';
import { userRepository } from '@/repositories/user.repository';
import { AppError } from '@/utils/app.error';
import { LoginDto, RegisterDto, UpdateProfileDto } from '@/validators/auth.validator';

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
}

export function sanitizeUser(user: User) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl,
    role: user.role,
    preferredBudgetTier: user.preferredBudgetTier,
    isVerified: user.isVerified,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export function signAccessToken(user: Pick<User, 'id' | 'email' | 'role'>): string {
  const payload: JwtPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
  };

  return jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn as SignOptions['expiresIn'],
  });
}

export function verifyAccessToken(token: string): JwtPayload {
  const decoded = jwt.verify(token, config.jwt.secret);

  if (
    typeof decoded !== 'object' ||
    decoded === null ||
    typeof decoded.sub !== 'string' ||
    typeof decoded.email !== 'string' ||
    typeof decoded.role !== 'string'
  ) {
    throw AppError.unauthorized('Invalid authentication token.');
  }

  return {
    sub: decoded.sub,
    email: decoded.email,
    role: decoded.role as UserRole,
  };
}

export const authService = {
  async register(dto: RegisterDto) {
    const existing = await userRepository.findByEmail(dto.email);
    if (existing) {
      throw AppError.conflict('An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(dto.password, config.bcrypt.saltRounds);

    const user = await userRepository.create({
      name: dto.name,
      email: dto.email,
      passwordHash,
      role: UserRole.USER,
      preferredBudgetTier: dto.preferredBudgetTier,
    });

    const token = signAccessToken(user);
    return { user: sanitizeUser(user), token };
  },

  async login(dto: LoginDto) {
    const user = await userRepository.findByEmail(dto.email);
    if (!user || !user.passwordHash) {
      throw AppError.unauthorized('Invalid email or password.');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isPasswordValid) {
      throw AppError.unauthorized('Invalid email or password.');
    }

    if (!user.isActive) {
      throw AppError.forbidden('Your account has been deactivated.');
    }

    const token = signAccessToken(user);
    return { user: sanitizeUser(user), token };
  },

  async getMe(userId: string) {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw AppError.unauthorized('User account no longer exists.');
    }

    if (!user.isActive) {
      throw AppError.forbidden('Your account has been deactivated.');
    }

    return sanitizeUser(user);
  },

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw AppError.notFound('User account not found.');
    }

    const updated = await userRepository.update(userId, {
      ...(dto.name !== undefined && { name: dto.name }),
      ...(dto.preferredBudgetTier !== undefined && {
        preferredBudgetTier: dto.preferredBudgetTier,
      }),
      ...(dto.avatarUrl !== undefined && { avatarUrl: dto.avatarUrl }),
    });

    return sanitizeUser(updated);
  },
};
