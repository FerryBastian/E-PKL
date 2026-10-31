// "Hari ini" menurut zona perusahaan dalam format YYYY-MM-DD, untuk dibandingkan dengan tanggal dari API.
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
