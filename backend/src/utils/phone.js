// Nomor HP Indonesia dalam format internasional tanpa tanda (628...), atau null bila bukan nomor HP. Nomor kantor ditolak
// karena tidak punya WhatsApp, jadi pesan tidak terbuang ke nomor yang pasti gagal.
export function toWhatsappNumber(value) {
  const digits = String(value ?? '').replace(/[\s().+-]/g, '');
  if (!/^\d+$/.test(digits)) return null;
  const number = digits.replace(/^(0|62)?(?=8)/, '62');
  return /^628\d{7,12}$/.test(number) ? number : null;
}
