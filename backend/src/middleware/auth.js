import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/app-error.js';
import { asyncHandler } from '../utils/async-handler.js';

export const canSwitchAccounts = (user) => Boolean(env.roleSwitchEnabled && user?.isActive && user.canSwitchRole);

const unauthorized = () => new AppError('Sesi Anda sudah berakhir. Silakan masuk kembali.', 401, 'UNAUTHORIZED');

// Pengguna dibaca ulang dari database di setiap request, jadi akun yang dinonaktifkan langsung kehilangan akses.
export const authenticate = asyncHandler(async (req, res, next) => {
  const header = req.get('authorization') || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw unauthorized();
  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    throw unauthorized();
  }
  const user = await prisma.user.findUnique({ where: { id: Number(payload.sub) } });
  if (!user || !user.isActive) throw unauthorized();
  // Token peralihan akun demo (`act` = superadmin) hanya sah selama fitur menyala dan superadmin masih berhak.
  if (payload.act) {
    const actor = await prisma.user.findUnique({ where: { id: Number(payload.act) } });
    if (!canSwitchAccounts(actor)) throw unauthorized();
    req.actor = { id: actor.id, name: actor.name };
  }
  req.user = { id: user.id, name: user.name, email: user.email, role: user.role, divisionId: user.divisionId, schoolId: user.schoolId };
  next();
});

export const authorize = (...roles) => Object.assign((req, res, next) => {
  if (!req.user) return next(unauthorized());
  if (!roles.includes(req.user.role)) return next(new AppError('Anda tidak memiliki akses ke fitur ini.', 403, 'FORBIDDEN'));
  next();
}, { openapi: { roles } });
