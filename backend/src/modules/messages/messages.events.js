import { EventEmitter } from 'node:events';

// Pengumuman perubahan chat ke stream SSE yang terbuka. Disimpan di memori proses, jadi backend harus berjalan satu proses;
// bila kelak lebih dari satu, ganti dengan LISTEN/NOTIFY PostgreSQL. Isinya hanya id percakapan: browser mengambil datanya
// lewat GET biasa, supaya hak akses dan tanda baca tetap di satu tempat. Sinyal mengetik pengecualian: tidak ada yang bisa
// diambil, jadi nama orangnya ikut di event, dan hanya dikirim ke pihak lawan bicara.
const bus = new EventEmitter();
bus.setMaxListeners(0);

// Staf hanya menerima chat perusahaannya (docs/multi-perusahaan.md); instansi menerima chatnya dengan kedua perusahaan.
const staffChannel = (companyId) => `staff:${companyId}`;
const schoolChannel = (schoolId) => `school:${schoolId}`;

export function publish(thread) {
  const event = { threadId: thread.id };
  bus.emit(staffChannel(thread.companyId), event);
  bus.emit(schoolChannel(thread.schoolId), event);
}

export function publishTyping(thread, user, active) {
  const event = { threadId: thread.id, typing: { id: user.id, name: user.name, active } };
  bus.emit(user.role === 'pemohon' ? staffChannel(thread.companyId) : schoolChannel(thread.schoolId), event);
}

function subscribe(channel, listener) {
  bus.on(channel, listener);
  return () => bus.off(channel, listener);
}
export const subscribeStaff = (companyId, listener) => subscribe(staffChannel(companyId), listener);
export const subscribeSchool = (schoolId, listener) => subscribe(schoolChannel(schoolId), listener);
