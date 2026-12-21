/**
 * Weather Service using Open-Meteo API (free, no API key required)
 * Trả về nhiệt độ, xác suất mưa và trạng thái thời tiết theo từng giờ tại TP.HCM.
 */

const HCMC_COORDS = {
  'Quận 1': { lat: 10.7756, lon: 106.7019 },
  'Quận 3': { lat: 10.7843, lon: 106.6844 },
  'Quận 6': { lat: 10.7481, lon: 106.6352 },
  'Quận 7': { lat: 10.734, lon: 106.7218 },
  'Quận 8': { lat: 10.724, lon: 106.6286 },
  'Quận 10': { lat: 10.7746, lon: 106.6679 },
  'Bình Thạnh': { lat: 10.8105, lon: 106.7091 },
  'Tân Bình': { lat: 10.8015, lon: 106.6526 },
  'Phú Nhuận': { lat: 10.7991, lon: 106.6803 },
  'Gò Vấp': { lat: 10.8387, lon: 106.6653 },
  'Bình Tân': { lat: 10.7652, lon: 106.6038 },
  'Tân Phú': { lat: 10.7918, lon: 106.6282 },
  'TP. Thủ Đức': { lat: 10.8494, lon: 106.7537 },
  default: { lat: 10.7769, lon: 106.7009 },
};

const WEATHER_CACHE_TTL_MS = 30 * 60 * 1000;
const weatherCache = new Map();

function describeWeatherCode(code, rainProb) {
  if (code >= 95) return { icon: '⛈️', label: 'Có dông', isRainy: true };
  if (code >= 61 || code >= 80 || rainProb >= 60) return { icon: '🌧️', label: 'Khả năng mưa cao', isRainy: true };
  if (code >= 51 || rainProb >= 40) return { icon: '🌦️', label: 'Có thể mưa nhẹ', isRainy: rainProb >= 50 };
  if (code >= 1 && code <= 3) return { icon: '⛅', label: 'Có mây', isRainy: false };
  return { icon: '☀️', label: 'Trời quang', isRainy: false };
}

export function getTodayVnIso() {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function addDaysIso(isoDate, days) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

async function fetchFromOpenMeteo({ targetDate, district, coords }) {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}` +
    `&hourly=temperature_2m,precipitation_probability,weathercode` +
    `&timezone=Asia%2FHo_Chi_Minh&start_date=${targetDate}&end_date=${targetDate}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'HouseOfSteelPickleball/1.0' },
    });
    if (!res.ok) {
      console.warn('Open-Meteo HTTP status:', res.status);
      return null;
    }

    const json = await res.json();
    const times = json?.hourly?.time || [];
    const temps = json?.hourly?.temperature_2m || [];
    const probs = json?.hourly?.precipitation_probability || [];
    const codes = json?.hourly?.weathercode || [];

    const byHour = {};
    for (let i = 0; i < times.length; i++) {
      const hourStr = String(times[i]).slice(11, 13);
      const temp = Math.round(Number(temps[i] ?? 30));
      const rainProb = Math.round(Number(probs[i] ?? 0));
      const code = Number(codes[i] ?? 0);
      const desc = describeWeatherCode(code, rainProb);
      byHour[`${hourStr}:00`] = {
        temp,
        rain_prob: rainProb,
        weather_code: code,
        icon: desc.icon,
        label: desc.label,
        is_rainy: desc.isRainy,
      };
    }

    return Object.keys(byHour).length > 0
      ? { date: targetDate, district: district || 'TP. HCM', source: 'open-meteo', by_hour: byHour }
      : null;
  } catch (err) {
    console.warn('Open-Meteo error:', err?.message || err);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchFromMetNo({ targetDate, district, coords }) {
  const url = `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${coords.lat}&lon=${coords.lon}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'HouseOfSteelPickleball/1.0 (https://gongmya.site)' },
    });
    if (!res.ok) {
      console.warn('MET Norway HTTP status:', res.status);
      return null;
    }
    const json = await res.json();
    const series = json?.properties?.timeseries || [];
    const byHour = {};

    for (const item of series) {
      const utcMs = Date.parse(item.time);
      if (Number.isNaN(utcMs)) continue;
      const vnIso = new Date(utcMs + 7 * 60 * 60 * 1000).toISOString();
      if (vnIso.slice(0, 10) !== targetDate) continue;

      const hourKey = `${vnIso.slice(11, 13)}:00`;
      const temp = Math.round(Number(item?.data?.instant?.details?.air_temperature ?? 30));
      const precipMm = Number(item?.data?.next_1_hours?.details?.precipitation_amount ?? 0);
      const symbol = String(item?.data?.next_1_hours?.summary?.symbol_code || '');

      let rainProb = 10;
      let code = 1;
      if (symbol.includes('thunder')) {
        rainProb = 85;
        code = 95;
      } else if (symbol.includes('heavyrain') || precipMm >= 2) {
        rainProb = 80;
        code = 65;
      } else if (symbol.includes('rain') || precipMm > 0.1) {
        rainProb = 60;
        code = 61;
      } else if (symbol.includes('cloudy')) {
        rainProb = 20;
        code = 3;
      } else if (symbol.includes('clearsky') || symbol.includes('fair')) {
        rainProb = 5;
        code = 0;
      }

      const desc = describeWeatherCode(code, rainProb);
      byHour[hourKey] = {
        temp,
        rain_prob: rainProb,
        weather_code: code,
        icon: desc.icon,
        label: desc.label,
        is_rainy: desc.isRainy,
      };
    }

    return Object.keys(byHour).length > 0
      ? { date: targetDate, district: district || 'TP. HCM', source: 'met-norway', by_hour: byHour }
      : null;
  } catch (err) {
    console.warn('MET Norway error:', err?.message || err);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function getHourlyWeather({ date, district }) {
  const targetDate = date || getTodayVnIso();
  const coords = HCMC_COORDS[district] || HCMC_COORDS.default;
  const cacheKey = `${targetDate}_${coords.lat}_${coords.lon}`;

  const cached = weatherCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < WEATHER_CACHE_TTL_MS) {
    return cached.data;
  }

  const payload =
    (await fetchFromOpenMeteo({ targetDate, district, coords })) ||
    (await fetchFromMetNo({ targetDate, district, coords }));

  if (payload) {
    weatherCache.set(cacheKey, { fetchedAt: Date.now(), data: payload });
  }
  return payload;
}
