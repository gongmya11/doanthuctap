/** Chuẩn hóa tiếng Việt không dấu / có dấu cho tìm kiếm song ngữ. */

export function stripAccents(text) {
  const input = String(text || '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function tokenizeBilingual(text) {
  const raw = String(text || '');
  const pieces = raw
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .split(/[^\p{L}\p{N}]+/u)
    .map((token) => token.trim())
    .filter((token) => token.length >= 2);

  const bag = new Set();
  for (const token of pieces) {
    bag.add(token.toLowerCase());
    bag.add(stripAccents(token));
  }
  return [...bag];
}

export function normalizeUtterance(text) {
  return stripAccents(text).replace(/\s+/g, ' ').trim();
}

export function vnNowParts(offsetDays = 0) {
  const shifted = new Date(Date.now() + 7 * 60 * 60 * 1000);
  shifted.setUTCDate(shifted.getUTCDate() + offsetDays);
  const pad = (n) => String(n).padStart(2, '0');
  return {
    date: `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}`,
    hour: shifted.getUTCHours(),
    time: `${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}:${pad(shifted.getUTCSeconds())}`,
  };
}

export function formatVnd(value) {
  const amount = Math.round(Number(value) || 0);
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
}

const STOPWORDS = new Set([
  'tim', 'cho', 'toi', 'minh', 'mot', 'cai', 'loai', 'duoi', 'tren', 'gia', 'voi', 'va', 'cua',
  'nguoi', 'moi', 'co', 'khong', 'nao', 'tai', 'hay', 'giup', 'xem', 'muon', 'can', 'duoc',
  'nhung', 'thi', 'la', 'cac', 'nha', 'ban', 'oi', 'nhe', 'gi', 'sao', 'the', 'nay', 'hom',
]);

export function contentTokens(text) {
  return tokenizeBilingual(text).filter((token) => !STOPWORDS.has(token) && !/^\d+$/.test(token));
}
