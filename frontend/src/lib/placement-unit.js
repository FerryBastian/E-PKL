// Apakah akun Divisi ini yang harus menyetujui langkah pertama sebuah usulan rolling atau perbantuan. Penempatan tertuju
// adalah (divisiTertujuId, workshopTertujuId) dari API. PIC tingkat divisi mewakili seluruh workshop di divisinya; PIC yang
// terikat workshop hanya untuk usulan yang tertuju ke workshopnya (aturan yang sama dengan backend, utils/unit-scope.js).
export const isTertuju = (user, change) => Boolean(user.division)
  && user.division.id === change.divisiTertujuId
  && (!user.workshop || user.workshop.id === change.workshopTertujuId);
