import { prisma } from '../src/config/prisma.js';
import { generateToken } from '../src/utils/tokens.js';
import { hashPassword } from '../src/modules/auth/auth.service.js';
import { linkStudentAccount } from '../src/modules/applications/applications.service.js';
import * as settings from '../src/modules/references/settings.service.js';

// Sekali jalan setelah migration akun_siswa: menautkan pendaftar lama ke akun siswa per email.
// Tanpa --kirim-undangan tidak ada email; siswa mengaktifkan akun lewat "Lupa kata sandi?" di halaman masuk.
const invite = process.argv.includes('--kirim-undangan');
const options = { passwordHash: await hashPassword(generateToken()), ttlMinutes: (await settings.get('account_invite_ttl_hours')) * 60, invite };
const pending = await prisma.applicationStudent.findMany({ where: { userId: null }, orderBy: { id: 'asc' } });
const count = { baru: 0, ada: 0, lewati: 0 };
for (const student of pending) {
  const result = await prisma.$transaction((tx) => linkStudentAccount(tx, student, options));
  count[result ?? 'lewati'] += 1;
}
console.log(`${pending.length} pendaftar diproses: ${count.baru} akun baru, ${count.ada} ditautkan ke akun yang ada, ${count.lewati} dilewati karena email dipakai akun peran lain.`);
if (count.baru && !invite) console.log('Undangan tidak dikirim. Siswa mengaktifkan akun lewat "Lupa kata sandi?" di halaman masuk.');
await prisma.$disconnect();
