import { Prisma } from '@prisma/client';
import multer from 'multer';
import { logger } from '../config/logger.js';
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
  if (error instanceof multer.MulterError) {
    normalized = error.code === 'LIMIT_FILE_SIZE'
      ? new AppError('Ukuran file melebihi batas yang diizinkan.', 413, 'FILE_TOO_LARGE')
      : new AppError('File tidak dapat diterima. Unggah satu file pada field "file".', 400, 'BAD_UPLOAD');
  }
  if (!(normalized instanceof AppError)) {
    logger.error(error?.message || 'Unhandled error', { requestId: req.id, stack: error?.stack });
    normalized = new AppError('Terjadi kesalahan pada server. Silakan coba lagi.');
  }
  const body = { success: false, message: normalized.message, error: { code: normalized.code, requestId: req.id } };
  if (normalized.details) body.error.details = normalized.details;
  // Jejak kode tidak pernah dikirim ke browser (audit 2026-11-19): server pengembangan juga dibuka lewat ngrok. Error
  // tak terduga sudah tercatat lengkap di log di atas, bisa dicari lewat requestId.
  res.status(normalized.status).json(body);
};
