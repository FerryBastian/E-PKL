import { prisma } from '../../config/prisma.js';

const profileInclude = { division: { select: { id: true, name: true } }, school: { select: { id: true, name: true } } };

export const findByEmail = (email, db = prisma) => db.user.findUnique({ where: { email } });
export const findProfileById = (id, db = prisma) => db.user.findUnique({ where: { id }, include: profileInclude });
export const updateLastLogin = (id, db = prisma) => db.user.update({ where: { id }, data: { lastLoginAt: new Date() } });
export const updatePassword = (id, passwordHash, db = prisma) => db.user.update({ where: { id }, data: { passwordHash } });

export const toProfile = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  division: user.division ?? null,
  school: user.school ?? null,
});
