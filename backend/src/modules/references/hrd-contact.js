import { prisma } from '../../config/prisma.js';
import * as companies from '../companies/companies.service.js';
import * as settings from './settings.service.js';

// Kontak HRD per perusahaan (pengaturan hrd_contact, 2026-11-16): HRD selalu milik satu perusahaan.

// Kontak HRD satu perusahaan, atau null bila belum diisi.
export async function hrdContactOf(companyId, db = prisma) {
  const contact = await settings.get('hrd_contact', db, { companyId });
  return contact?.email || contact?.phone ? { email: contact.email || null, phone: contact.phone || null } : null;
}

// Kontak HRD setiap perusahaan aktif beserta namanya, untuk tempat yang tidak tahu perusahaannya (kaki halaman publik,
// tautan yang tidak dikenal). Perusahaan yang belum mengisi kontak dilewati.
export async function hrdContacts() {
  const list = [];
  for (const company of await companies.listActive()) {
    const contact = await hrdContactOf(company.id);
    if (contact) list.push({ kode: company.kode, nama: company.nama, namaSingkat: company.namaSingkat, ...contact });
  }
  return list;
}

const reach = (contact) => [contact.email, contact.phone].filter(Boolean).join(' atau ');

// Kalimat "hubungi HRD" untuk pesan galat tautan: HRD perusahaannya bila diketahui, atau HRD setiap perusahaan dengan namanya.
// `ajakan` melanjutkan kalimat, mis. " untuk meminta tautan baru".
export async function contactSentence(companyId, ajakan = '') {
  if (companyId) {
    const company = await prisma.company.findUnique({ where: { id: companyId }, select: { nama: true } });
    const contact = await hrdContactOf(companyId);
    return `Hubungi HRD ${company?.nama ?? 'perusahaan'}${contact ? ` di ${reach(contact)}` : ''}${ajakan}.`;
  }
  const all = await hrdContacts();
  if (!all.length) return `Hubungi HRD perusahaan tempat Anda mendaftar${ajakan}.`;
  return `Hubungi HRD perusahaan tempat Anda mendaftar${ajakan}: ${all.map((c) => `${c.namaSingkat} di ${reach(c)}`).join('; ')}.`;
}
