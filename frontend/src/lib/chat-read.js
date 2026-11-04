// Terbaca bersifat kumulatif: pesan sendiri terakhir yang sudah terbaca mewakili semua pesan sebelumnya, jadi label cukup
// ditulis di satu pesan.
export function lastReadId(messages, readAt, isOwn) {
  if (!readAt) return null;
  const limit = new Date(readAt);
  return messages.findLast((m) => isOwn(m) && new Date(m.createdAt) <= limit)?.id ?? null;
}
