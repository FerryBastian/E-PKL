import { AppError } from '../utils/app-error.js';

// Hasil parse menggantikan req.body/params; query disimpan di req.validatedQuery karena req.query di Express 5 hanya getter.
// Skema ditempel ke middleware (`openapi`) supaya scripts/openapi.js bisa membaca skema yang benar-benar dipakai.
export const validate = (schemas) => Object.assign((req, res, next) => {
  const details = [];
  const parsed = {};
  for (const part of ['body', 'query', 'params']) {
    if (!schemas[part]) continue;
    const result = schemas[part].safeParse(req[part] ?? {});
    if (result.success) parsed[part] = result.data;
    else details.push(...result.error.issues.map((issue) => ({ field: issue.path.join('.') || part, message: issue.message })));
  }
  if (details.length) return next(new AppError('Periksa kembali isian Anda.', 400, 'VALIDATION_ERROR', details));
  if (parsed.body) req.body = parsed.body;
  if (parsed.params) req.params = parsed.params;
  if (parsed.query) req.validatedQuery = parsed.query;
  next();
}, { openapi: { schemas } });
