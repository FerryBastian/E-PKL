import { z } from '../../config/zod.js';
import { listQuery } from '../../utils/pagination.js';

const name = z.string().trim().min(1).max(120);
const flag = z.enum(['true', 'false']).transform((value) => value === 'true');

export const idParams = z.object({ id: z.coerce.number().int().positive() });

export const listReferenceQuery = listQuery(['name', 'createdAt'], 'name').extend({ includeInactive: flag.optional() });
export const listWorkshopQuery = listReferenceQuery.extend({ divisionId: z.coerce.number().int().positive().optional() });

// Teks untuk beranda publik; string kosong disimpan sebagai null.
const publicText = (max) => z.string().trim().max(max).transform((value) => value || null).nullable().optional();
const deskripsi = publicText(500);
const kegiatan = publicText(1000);
// Aspek penilaian khusus divisi atau workshop (review klien butir 11); null atau daftar kosong = memakai daftar di atasnya.
const aspekPenilaian = z.array(z.string().trim().min(2).max(60)).max(12)
  .refine((list) => new Set(list.map((x) => x.toLowerCase())).size === list.length, { message: 'Nama aspek tidak boleh sama.' })
  .transform((list) => (list.length ? list : null)).nullable().optional();
// "Kompetensi keahlian" di daftar nilai sertifikat (mis. CNC Operator); kosong = ikut di atasnya.
const kompetensiKeahlian = publicText(80);
const changed = (body) => Object.keys(body).length > 0;
const noChange = { message: 'Tidak ada perubahan yang dikirim.' };

export const createNamed = z.object({ name });
export const createDivision = z.object({ name, deskripsi });
export const createWorkshop = z.object({ divisionId: z.coerce.number().int().positive(), name, kegiatan });
export const updateNamed = z.object({ name: name.optional(), isActive: z.boolean().optional() }).refine(changed, noChange);
export const updateDivision = z.object({ name: name.optional(), isActive: z.boolean().optional(), deskripsi, aspekPenilaian, kompetensiKeahlian }).refine(changed, noChange);
export const updateWorkshop = z.object({ name: name.optional(), isActive: z.boolean().optional(), kegiatan, aspekPenilaian, kompetensiKeahlian }).refine(changed, noChange);
