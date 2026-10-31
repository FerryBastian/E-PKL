import { Prisma } from '@prisma/client';
import { env } from '../config/env.js';
import { AppError } from '../utils/app-error.js';

const known = (error, code) => error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;

export const notFound = (req, res, next) => next(new AppError('Alamat API tidak ditemukan.', 404, 'NOT_FOUND'));
export const errorHandler = (error, req, res, _next) => {
  let normalized = error;
  if (known(error, 'P2002')) normalized = new AppError('Data dengan nilai yang sama sudah ada.', 409, 'CONFLICT');
  if (known(error, 'P2025')) normalized = new AppError('Data tidak ditemukan.', 404, 'NOT_FOUND');
  if (known(error, 'P2003')) normalized = new AppError('Data yang dipilih tidak ditemukan atau sudah dihapus.', 400, 'INVALID_REFERENCE');
  if (error?.type === 'entity.too.large') normalized = new AppError('Data yang dikirim terlalu besar.', 413, 'PAYLOAD_TOO_LARGE');
  if (error?.type === 'entity.parse.failed') normalized = new AppError('Format data tidak valid.', 400, 'BAD_REQUEST');
  if (!(normalized instanceof AppError)) {
    console.error(error);
    normalized = new AppError('Terjadi kesalahan pada server. Silakan coba lagi.');
  }
  const body = { success: false, message: normalized.message, error: { code: normalized.code, requestId: req.id } };
  if (normalized.details) body.error.details = normalized.details;
  if (env.nodeEnv === 'development') body.error.stack = error.stack;
  res.status(normalized.status).json(body);
};
