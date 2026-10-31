import { z } from '../config/zod.js';

// Skema query bersama untuk semua endpoint daftar; `sort` berupa nama field, awali "-" untuk urutan menurun.
export const listQuery = (sortable, defaultSort = '-createdAt') => z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
  sort: z.string().default(defaultSort).refine((value) => sortable.includes(value.replace(/^-/, '')), { message: 'Urutan tidak tersedia.' }),
});

export function toPrismaPage({ page, limit, sort }) {
  const field = sort.replace(/^-/, '');
  return { skip: (page - 1) * limit, take: limit, orderBy: { [field]: sort.startsWith('-') ? 'desc' : 'asc' } };
}

export const pageMeta = ({ page, limit }, total) => ({ page, limit, total });
