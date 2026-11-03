import { defaultLetterTemplates } from '../../config/letter-templates.js';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import * as audit from '../audit/audit.service.js';

// Template surat per jenis (workflow bagian C: administrator mengatur template). Mengubah template membuat versi baru
// dan menonaktifkan versi lama, jadi surat yang sudah terbit tetap merujuk isinya sendiri (PDF tersimpan).
const TYPES = Object.keys(defaultLetterTemplates);

export async function list(db = prisma) {
  const rows = await db.letterTemplate.findMany({ where: { isActive: true }, orderBy: { version: 'desc' } });
  return TYPES.map((type) => {
    const active = rows.find((r) => r.type === type);
    const fallback = defaultLetterTemplates[type];
    return {
      type, name: active?.name ?? fallback.name, perihal: active?.perihal ?? fallback.perihal, body: active?.body ?? fallback.body,
      variables: fallback.variables, version: active?.version ?? 0, updatedAt: active?.updatedAt ?? null, bawaan: !active,
    };
  });
}

export async function update(type, { perihal, body }, user) {
  if (!TYPES.includes(type)) throw new AppError('Jenis surat tidak dikenal.', 404, 'NOT_FOUND');
  const fallback = defaultLetterTemplates[type];
  // Variabel yang tidak dikenal kemungkinan salah ketik; {{tabel_peserta}} boleh di paragrafnya sendiri.
  const unknown = [...body.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).filter((v) => v !== 'tabel_peserta' && !fallback.variables.includes(v));
  if (unknown.length) {
    throw new AppError('Periksa kembali isian Anda.', 400, 'VALIDATION_ERROR', [{ field: 'body', message: `Variabel tidak dikenal: ${[...new Set(unknown)].map((v) => `{{${v}}}`).join(', ')}.` }]);
  }
  return prisma.$transaction(async (tx) => {
    const current = await tx.letterTemplate.findFirst({ where: { type, isActive: true }, orderBy: { version: 'desc' } });
    await tx.letterTemplate.updateMany({ where: { type, isActive: true }, data: { isActive: false } });
    const created = await tx.letterTemplate.create({
      data: { type, name: fallback.name, perihal, body, variables: fallback.variables, version: (current?.version ?? 0) + 1, createdBy: user.id },
    });
    await audit.log(tx, {
      entity: 'letter_templates', entityId: created.id, action: 'update',
      oldValue: current ? { version: current.version, perihal: current.perihal } : null, newValue: { version: created.version, perihal }, userId: user.id,
    });
    return (await list(tx)).find((t) => t.type === type);
  });
}
