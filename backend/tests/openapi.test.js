import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { OUTPUT, buildSpec } from '../scripts/openapi.js';

const spec = buildSpec();
const operations = Object.entries(spec.paths).flatMap(([path, ops]) => Object.entries(ops).map(([method, op]) => ({ path, method, op })));

describe('dokumentasi OpenAPI', () => {
  it('docs/openapi.json sama dengan hasil route saat ini (jalankan npm run docs:openapi bila gagal)', () => {
    expect(JSON.parse(readFileSync(OUTPUT, 'utf8'))).toEqual(spec);
  });

  it('struktur valid: operationId unik, parameter path cocok, semua $ref ada', () => {
    const ids = operations.map(({ op }) => op.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const { path, op } of operations) {
      const inPath = [...path.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
      expect((op.parameters ?? []).filter((p) => p.in === 'path').map((p) => p.name).sort(), path).toEqual(inPath);
    }
    const refs = [...JSON.stringify(spec).matchAll(/"\$ref":"#\/([^"]+)"/g)].map((m) => m[1]);
    for (const ref of refs) expect(ref.split('/').reduce((node, key) => node?.[key], spec), ref).toBeDefined();
  });

  it('endpoint tanpa login hanya yang memang publik', () => {
    const open = operations.filter(({ op }) => !op.security.length).map(({ method, path }) => `${method.toUpperCase()} ${path.replace('/api/v1', '')}`).sort();
    expect(open).toEqual([
      'GET /auth/google',
      'GET /auth/google/callback',
      'GET /auth/options',
      'GET /health',
      'GET /public/company',
      'GET /public/divisions',
      'GET /public/participant-form/{token}',
      'GET /public/quotas',
      'GET /public/quotas/filters',
      'GET /public/quotas/{id}',
      'GET /public/schools',
      'GET /public/status/{token}',
      'GET /public/upload-rules',
      'POST /auth/forgot-password',
      'POST /auth/login',
      'POST /auth/logout',
      'POST /auth/refresh',
      'POST /auth/register-sekolah',
      'POST /auth/reset-password',
      'POST /auth/verify-email',
      'POST /public/applications',
      'POST /public/participant-form/{token}',
    ]);
    // Semua endpoint publik dan token kena rate limit, kecuali health, refresh, dan logout.
    const unlimited = operations.filter(({ op }) => !op.security.length && !op.responses[429]).map(({ path }) => path.replace('/api/v1', ''));
    expect(unlimited.sort()).toEqual(['/auth/logout', '/auth/refresh', '/health']);
  });

  it('dashboard dan audit log hanya untuk admin dan HRD', () => {
    expect(spec.paths['/api/v1/dashboard/summary'].get['x-roles']).toEqual(['admin', 'hrd']);
    expect(spec.paths['/api/v1/audit-logs'].get['x-roles']).toEqual(['admin', 'hrd']);
  });

  it('portal pengajuan saya hanya untuk akun siswa', () => {
    expect(spec.paths['/api/v1/my/applications'].get['x-roles']).toEqual(['siswa']);
    expect(spec.paths['/api/v1/my/applications/{id}/data-link'].post['x-roles']).toEqual(['siswa']);
  });
});
