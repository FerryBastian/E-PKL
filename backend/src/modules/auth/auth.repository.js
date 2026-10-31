import { prisma } from '../../config/prisma.js';

export const createRefreshToken = (data, db = prisma) => db.refreshToken.create({ data });
export const findRefreshToken = (tokenHash, db = prisma) => db.refreshToken.findUnique({ where: { tokenHash }, include: { user: true } });
export const revokeRefreshToken = (id, db = prisma) => db.refreshToken.update({ where: { id }, data: { revokedAt: new Date() } });
// Bersyarat agar dari dua rotasi yang berjalan bersamaan hanya satu yang berhasil.
export const revokeRefreshTokenIfActive = (id, db = prisma) => db.refreshToken.updateMany({
  where: { id, revokedAt: null },
  data: { revokedAt: new Date() },
});
export const revokeAllRefreshTokens = (userId, db = prisma) => db.refreshToken.updateMany({
  where: { userId, revokedAt: null },
  data: { revokedAt: new Date() },
});

export const createSecureToken = (data, db = prisma) => db.secureToken.create({ data });
export const findSecureToken = (tokenHash, purpose, db = prisma) => db.secureToken.findFirst({ where: { tokenHash, purpose } });
export const markSecureTokenUsed = (id, db = prisma) => db.secureToken.update({ where: { id }, data: { usedAt: new Date() } });
export const expireUnusedSecureTokens = (subjectType, subjectId, purpose, db = prisma) => db.secureToken.updateMany({
  where: { subjectType, subjectId, purpose, usedAt: null },
  data: { usedAt: new Date() },
});
