import { prisma } from '../../config/prisma.js';

const activeWorkshops = (includeInactive) => ({
  where: includeInactive ? {} : { isActive: true },
  orderBy: { name: 'asc' },
  select: { id: true, divisionId: true, name: true, isActive: true, kegiatan: true },
});

export const findDivisions = (where, page, includeInactive) => prisma.$transaction([
  prisma.division.findMany({ where, ...page, include: { workshops: activeWorkshops(includeInactive) } }),
  prisma.division.count({ where }),
]);
export const findDivisionById = (id) => prisma.division.findUnique({ where: { id } });
export const findDivisionByName = (name) => prisma.division.findFirst({ where: { name: { equals: name, mode: 'insensitive' } } });
export const createDivision = (data) => prisma.division.create({ data, include: { workshops: true } });
export const updateDivision = (id, data) => prisma.division.update({ where: { id }, data, include: { workshops: activeWorkshops(true) } });

export const findWorkshops = (where, page) => prisma.$transaction([
  prisma.workshop.findMany({ where, ...page, include: { division: { select: { id: true, name: true } } } }),
  prisma.workshop.count({ where }),
]);
export const findWorkshopById = (id, db = prisma) => db.workshop.findUnique({ where: { id } });
export const findWorkshopByName = (divisionId, name) => prisma.workshop.findFirst({
  where: { divisionId, name: { equals: name, mode: 'insensitive' } },
});
export const createWorkshop = (data) => prisma.workshop.create({ data });
export const updateWorkshop = (id, data) => prisma.workshop.update({ where: { id }, data });

export const findMajors = (where, page) => prisma.$transaction([prisma.major.findMany({ where, ...page }), prisma.major.count({ where })]);
export const findMajorById = (id) => prisma.major.findUnique({ where: { id } });
// Beranda publik: divisi dan workshop aktif beserta jumlah kuota yang sedang dibuka.
export const findPublicDivisions = (openWhere) => prisma.division.findMany({
  where: { isActive: true },
  orderBy: { name: 'asc' },
  select: {
    id: true,
    companyId: true,
    name: true,
    deskripsi: true,
    workshops: { where: { isActive: true }, orderBy: { name: 'asc' }, select: { id: true, name: true, kegiatan: true } },
    _count: { select: { requests: { where: openWhere } } },
  },
});
export const findMajorByName = (name) => prisma.major.findFirst({ where: { name: { equals: name, mode: 'insensitive' } } });
export const createMajor = (data) => prisma.major.create({ data });
export const updateMajor = (id, data) => prisma.major.update({ where: { id }, data });
