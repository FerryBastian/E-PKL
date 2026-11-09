const filled = (value) => Boolean(String(value ?? '').trim());

// Kemajuan formulir data diri per bagian, untuk penanda di HP. Hanya panduan: aturan wajib yang berlaku tetap di server.
export function dataFormProgress({ form, documents, docs, savedAccount, isMinor }) {
  const documentDone = (doc) => !doc.required || Boolean(documents[doc.type]) || (Boolean(doc.status) && doc.status !== 'ditolak');
  return [
    { id: 'bagian-identitas', label: 'Identitas', done: [form.tempatLahir, form.tanggalLahir, form.alamat].every(filled) },
    { id: 'bagian-kontak', label: 'Kontak', done: filled(form.phone) && (!isMinor || filled(form.phoneWali)) },
    {
      id: 'bagian-rekening',
      label: 'Rekening',
      done: [form.bankName, form.namaPemilikRekening, form.hubunganPemilik].every(filled) && (filled(form.noRekening) || Boolean(savedAccount)),
    },
    { id: 'bagian-dokumen', label: 'Dokumen', done: docs.every(documentDone) },
  ];
}
