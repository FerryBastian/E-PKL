// Kode perusahaan pemakai E-PKL (docs/multi-perusahaan.md). Dipakai rute portal (/dtech, /bmi) supaya alamat lain seperti
// /masuk tidak tertangkap sebagai nama perusahaan. Perusahaan baru perlu ditambahkan di sini dan di tabel companies.
export const COMPANY_CODES = ['dtech', 'bmi'];
export const companyParam = `:perusahaan(${COMPANY_CODES.join('|')})`;
