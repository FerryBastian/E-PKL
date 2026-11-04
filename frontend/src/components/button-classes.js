// Dipakai BaseButton dan RouterLink yang tampil sebagai tombol, supaya keduanya identik.
const base = 'inline-flex items-center justify-center gap-2 rounded-full text-sm font-semibold transition-colors duration-150 '
  + 'disabled:cursor-not-allowed disabled:opacity-60';

const variants = {
  primary: 'bg-primer px-5 text-di-primer hover:bg-primer-hover',
  secondary: 'border border-garis-kuat bg-permukaan px-5 text-tautan hover:bg-primer-lembut',
  danger: 'bg-bahaya px-5 text-di-bahaya hover:underline underline-offset-2',
  text: 'px-2 text-tautan hover:underline underline-offset-2',
};

// `compact`: 32px hanya di layar ≥1024px (aksi di baris tabel), tetap 44px di layar lebih kecil.
export function buttonClasses(variant = 'primary', { compact = false, block = false } = {}) {
  return [base, variants[variant], compact ? 'h-11 lg:h-8 lg:px-3' : 'h-11', block ? 'w-full' : ''].join(' ');
}
