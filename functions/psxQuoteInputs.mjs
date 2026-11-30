import { PSX_PRICE_PATH, psxCacheKey } from './psxDataModel.mjs';

export function psxDatasetCachePath(path) {
  return 'PSX/api/' + psxCacheKey(path);
}

export function decodePsxDataset(entry) {
  const value = JSON.parse(entry.payload);
  if (!value || typeof value !== 'object' || !('data' in value)
      || !Number.isFinite(Date.parse(value.meta?.timestamp)) || !Number.isFinite(entry.fetchedAt)) {
    throw new Error('Invalid cached market data.');
  }
  return value;
}

export function fetchPsxQuotePayload(loadDataset) {
  return loadDataset(PSX_PRICE_PATH).catch(() => loadDataset('/screener'));
}

/** Reads the shared cache using the server's Realtime Database adapter. */
export async function readPsxQuotePoints(db) {
  const payload = await fetchPsxQuotePayload(async path => {
    const snapshot = await db.ref(psxDatasetCachePath(path)).get();
    const entry = snapshot.val();
    if (!entry?.payload) throw new Error('Shared PSX dataset is unavailable.');
    return decodePsxDataset(entry);
  });
  return parsePsxScreener(payload);
}

export function pakistanDay(time) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(time));
  const get = (type) => parts.find(part => part.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function parsePsxScreener(payload, fallbackTime = new Date().toISOString()) {
  if (!Array.isArray(payload?.data)) throw new Error('PSX Data returned an unexpected response.');
  const suppliedTime = typeof payload.meta?.timestamp === 'string' ? payload.meta.timestamp : '';
  const time = Number.isFinite(Date.parse(suppliedTime)) ? suppliedTime : fallbackTime;
  const points = {};
  for (const item of payload.data) {
    const symbol = typeof item?.symbol === 'string' ? item.symbol.trim().toUpperCase() : '';
    const price = Number(item?.price);
    if (!/^[A-Z0-9][A-Z0-9-]{0,15}$/.test(symbol) || !Number.isFinite(price) || price <= 0) continue;
    const observed = typeof item.time === 'string' && Number.isFinite(Date.parse(item.time)) ? item.time : time;
    const provider = item.source === 'psx-investors' || item.source === 'psx-lens' ? item.source : 'psxdata';
    points[symbol] = [{ date: pakistanDay(observed), time: observed, price, provider }];
  }
  return points;
}
