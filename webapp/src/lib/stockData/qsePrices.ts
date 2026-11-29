import type { PricePoint, Workbook } from '../../types/workbook';
export interface MarketObservation extends PricePoint {
  id: string;
  source: 'shared' | 'manual';
  dayHigh?: number | null;
  dayLow?: number | null;
  priceKey?: string;
}
export function qatarDay(time = new Date().toISOString()): string {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone:'Asia/Qatar', year:'numeric',month:'2-digit',day:'2-digit' }).formatToParts(new Date(time));
  const part = (type: string) => parts.find(value => value.type === type)!.value;
  return part('year') + '-' + part('month') + '-' + part('day');
}
export const QSE_LIVE_PRICE_LIMIT = 1000;

export function selectQseLivePriceTickers(workbook: Pick<Workbook, 'transactions' | 'watchlist' | 'tradePlans' | 'priceHistory'>): string[] {
  const tickers = new Set([
    ...workbook.transactions.map(trade => trade.ticker),
    ...workbook.watchlist.map(item => item.ticker),
    ...workbook.tradePlans.flatMap(plan => [plan.defaultTicker || '', ...plan.legs.map(leg => leg.ticker)]),
    ...Object.keys(workbook.priceHistory),
  ]);
  return [...tickers].filter(ticker => /^[A-Z][A-Z0-9]{1,5}$/.test(ticker)).sort();
}

export function normalizeQseLivePrices(snapshot: unknown): PricePoint[] {
  if (!snapshot || typeof snapshot !== 'object') return [];
  return Object.values(snapshot)
    .filter((point): point is PricePoint & { time: string } =>
      !!point && typeof point === 'object' && Number.isFinite(point.price) &&
      typeof point.time === 'string' && Number.isFinite(Date.parse(point.time)))
    .map(point => ({ ...point, date: qatarDay(point.time) }));
}

export function combinedQsePrices(shared: Record<string, PricePoint & {dayHigh?: number; dayLow?: number; priceKey?: string}> | null, manual: PricePoint[], from: string, to: string): MarketObservation[] {
  const rows: MarketObservation[] = [
    ...Object.entries(shared || {}).filter(([,p]) => p && Number.isFinite(p.price) && p.price > 0).map(([id,p]) => ({ ...p, id:'shared:'+id, source:'shared' as const })),
    ...manual.map((p,index) => ({ ...p,id:'manual:'+index,source:'manual' as const })),
  ];
  return rows.map(p => ({...p,date:p.time && Number.isFinite(Date.parse(p.time)) ? qatarDay(p.time) : p.date}))
    .filter(p => Number.isFinite(p.price) && p.price > 0 && p.date >= from && p.date <= to)
    .sort((a,b) => (b.time || b.date).localeCompare(a.time || a.date) || a.id.localeCompare(b.id));
}
