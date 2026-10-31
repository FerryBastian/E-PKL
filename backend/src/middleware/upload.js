import multer from 'multer';
import * as settings from '../modules/references/settings.service.js';
import { asyncHandler } from '../utils/async-handler.js';

// File ditahan di memori dulu supaya tipenya bisa diperiksa dari isi sebelum ditulis ke disk.
// Batas ukuran dibaca dari settings di setiap request, jadi perubahan oleh admin langsung berlaku.
export const singleFile = (field = 'file') => Object.assign(asyncHandler(async (req, res, next) => {
  const maxMb = await settings.get('upload_max_size_mb');
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: maxMb * 1024 * 1024, files: 1, fields: 10 } });
  upload.single(field)(req, res, next);
}), { openapi: { files: [field] } });

// Beberapa field file sekaligus (mis. dokumen peserta), masing-masing paling banyak satu file.
export const namedFiles = (names) => Object.assign(asyncHandler(async (req, res, next) => {
  const maxMb = await settings.get('upload_max_size_mb');
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: maxMb * 1024 * 1024, files: names.length, fields: 20 } });
  upload.fields(names.map((name) => ({ name, maxCount: 1 })))(req, res, next);
}), { openapi: { files: names } });
