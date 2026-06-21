import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { config } from '../config.js';
import { prisma } from '../db.js';

export const COOKIE_NAME = 'tt_admin';

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 10);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export function signToken(adminId: string): string {
  return jwt.sign({ sub: adminId }, config.jwtSecret, { expiresIn: '7d' });
}

export function verifyToken(token: string): string | null {
  try {
    const payload = jwt.verify(token, config.jwtSecret) as { sub: string };
    return payload.sub;
  } catch {
    return null;
  }
}

// Fastify preHandler that requires a valid admin session (cookie or Bearer).
export async function requireAdmin(req: FastifyRequest, reply: FastifyReply) {
  const cookieToken = (req.cookies as Record<string, string> | undefined)?.[COOKIE_NAME];
  const auth = req.headers.authorization;
  const bearer = auth?.startsWith('Bearer ') ? auth.slice(7) : undefined;
  const token = cookieToken || bearer;
  const adminId = token ? verifyToken(token) : null;
  if (!adminId) {
    reply.code(401).send({ error: 'Unauthorized' });
    return reply;
  }
  const admin = await prisma.admin.findUnique({ where: { id: adminId } });
  if (!admin) {
    reply.code(401).send({ error: 'Unauthorized' });
    return reply;
  }
  (req as any).admin = admin;
}
