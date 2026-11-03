// Menyusun docs/openapi.json dari route dan skema zod yang benar-benar dipakai server.
// Jalankan: npm run docs:openapi --workspace=backend. Test openapi.test.js gagal bila file belum diperbarui.
import { writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { z } from '../src/config/zod.js';
import { authenticate } from '../src/middleware/auth.js';
import * as limiters from '../src/middleware/rate-limit.js';
import { mounts } from '../src/routes.js';

export const OUTPUT = fileURLToPath(new URL('../../docs/openapi.json', import.meta.url));

const LIMITS = {
  loginLimiter: '10 percobaan gagal per 15 menit',
  googleLimiter: '30 permintaan per 15 menit',
  passwordResetLimiter: '5 permintaan per 15 menit',
  publicLimiter: '60 permintaan per menit',
  applyLimiter: '10 pengajuan per 15 menit',
};
const limiterNames = new Map(Object.entries(limiters).map(([name, fn]) => [fn, name]));

const toSchema = (schema) => {
  const json = z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' });
  delete json.$schema;
  return json;
};

// Kumpulkan informasi dari middleware: login, peran, rate limit, skema validasi, dan field file.
function collect(handles, into) {
  for (const handle of handles) {
    if (handle === authenticate) into.auth = true;
    if (limiterNames.has(handle)) into.limits.push(limiterNames.get(handle));
    const meta = handle.openapi;
    if (!meta) continue;
    if (meta.roles) into.roles = meta.roles;
    if (meta.schemas) into.schemas = meta.schemas;
    if (meta.files) into.files = meta.files;
  }
}

function parameters(schema, location) {
  if (!schema) return [];
  const json = toSchema(schema);
  return Object.entries(json.properties ?? {}).map(([name, property]) => ({
    name, in: location, required: location === 'path' || (json.required ?? []).includes(name), schema: property,
  }));
}

function requestBody(info) {
  const body = info.schemas?.body ? toSchema(info.schemas.body) : null;
  if (info.files) {
    const schema = { type: 'object', properties: { ...(body?.properties ?? {}) }, required: body?.required ?? [] };
    for (const field of info.files) schema.properties[field] = { type: 'string', format: 'binary' };
    return { required: true, content: { 'multipart/form-data': { schema } } };
  }
  return body ? { required: true, content: { 'application/json': { schema: body } } } : undefined;
}

function describe(info) {
  const lines = [info.auth ? `Perlu login. Peran: ${info.roles ? info.roles.join(', ') : 'semua peran yang login'}.` : 'Publik, tanpa login.'];
  for (const name of info.limits) lines.push(`Rate limit: ${LIMITS[name] ?? name} per alamat IP.`);
  return lines.join('\n\n');
}

function operation(base, path, method, info) {
  const fullPath = `/api/v1${base}${path === '/' ? '' : path}`;
  const pathParams = [...fullPath.matchAll(/:(\w+)/g)].map((m) => m[1]);
  const declared = parameters(info.schemas?.params, 'path');
  const params = [
    ...pathParams.map((name) => declared.find((p) => p.name === name) ?? { name, in: 'path', required: true, schema: { type: 'string' } }),
    ...parameters(info.schemas?.query, 'query'),
  ];
  const responses = { 200: { $ref: '#/components/responses/Sukses' } };
  if (info.schemas || info.files) responses[400] = { $ref: '#/components/responses/ValidasiGagal' };
  if (info.auth) responses[401] = { $ref: '#/components/responses/BelumLogin' };
  if (info.roles) responses[403] = { $ref: '#/components/responses/TanpaAkses' };
  if (info.limits.length) responses[429] = { $ref: '#/components/responses/TerlaluBanyak' };
  responses.default = { $ref: '#/components/responses/Galat' };
  const op = {
    tags: [base.slice(1)],
    operationId: `${method}${fullPath.replace(/^\/api\/v1/, '').replace(/[/:-](\w)/g, (_, c) => c.toUpperCase())}`,
    description: describe(info),
    parameters: params.length ? params : undefined,
    requestBody: requestBody(info),
    security: info.auth ? [{ bearerAuth: [] }] : [],
    responses,
  };
  if (info.roles) op['x-roles'] = info.roles;
  return [fullPath.replace(/:(\w+)/g, '{$1}'), op];
}

const errorBody = {
  type: 'object',
  properties: {
    success: { const: false },
    message: { type: 'string' },
    error: {
      type: 'object',
      properties: {
        code: { type: 'string', description: 'Lihat daftar kode di docs/api.md.' },
        requestId: { type: 'string' },
        details: { type: 'array', items: { type: 'object', properties: { field: { type: 'string' }, message: { type: 'string' } } } },
      },
    },
  },
};
const errorResponse = (description) => ({ description, content: { 'application/json': { schema: { $ref: '#/components/schemas/Galat' } } } });

export function buildSpec() {
  const paths = {};
  for (const [base, router] of mounts) {
    const inherited = { auth: false, roles: null, limits: [] };
    for (const layer of router.stack) {
      if (!layer.route) {
        collect([layer.handle], inherited);
        continue;
      }
      const info = { ...inherited, limits: [...inherited.limits], schemas: null, files: null };
      collect(layer.route.stack.map((l) => l.handle), info);
      for (const method of Object.keys(layer.route.methods)) {
        const [path, op] = operation(base, layer.route.path, method, info);
        paths[path] = { ...paths[path], [method]: op };
      }
    }
  }
  return JSON.parse(JSON.stringify({
    openapi: '3.1.0',
    info: {
      title: 'E-PKL API',
      version: '1.0.0',
      description: 'Dibangkitkan dari route dan skema validasi server (backend/scripts/openapi.js). Penjelasan per modul, job harian, dan kode error ada di docs/api.md. '
        + 'Refresh token dikirim lewat cookie httpOnly `epkl_refresh` (path /api/v1/auth), bukan header.',
    },
    servers: [{ url: '/' }],
    paths: Object.fromEntries(Object.entries(paths).sort(([a], [b]) => a.localeCompare(b))),
    components: {
      securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
      schemas: {
        Sukses: {
          type: 'object',
          properties: {
            success: { const: true }, message: { type: 'string' }, data: {},
            meta: { type: 'object', description: 'Hanya di endpoint daftar.', properties: { page: { type: 'integer' }, limit: { type: 'integer' }, total: { type: 'integer' } } },
          },
        },
        Galat: errorBody,
      },
      responses: {
        Sukses: { description: 'Berhasil. Unduhan (CSV, XLSX, PDF, file) mengembalikan isi file, bukan JSON.', content: { 'application/json': { schema: { $ref: '#/components/schemas/Sukses' } } } },
        ValidasiGagal: errorResponse('VALIDATION_ERROR, error per field ada di error.details.'),
        BelumLogin: errorResponse('UNAUTHORIZED: token tidak ada atau kedaluwarsa.'),
        TanpaAkses: errorResponse('FORBIDDEN: peran tidak diizinkan.'),
        TerlaluBanyak: errorResponse('TOO_MANY_REQUESTS: batas permintaan terlampaui.'),
        Galat: errorResponse('Error lain (404 NOT_FOUND, 409 INVALID_STATE/INVALID_TRANSITION/CONFLICT, dan sebagainya).'),
      },
    },
  }));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const spec = buildSpec();
  writeFileSync(OUTPUT, `${JSON.stringify(spec, null, 2)}\n`);
  console.log(`${Object.values(spec.paths).reduce((n, p) => n + Object.keys(p).length, 0)} operasi ditulis ke ${OUTPUT}`);
  process.exit(0);
}
