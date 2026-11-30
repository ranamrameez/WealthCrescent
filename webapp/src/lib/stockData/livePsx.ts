import type { PSXWorkbook } from '../../types/psxWorkbook';
import type { PricePoint } from '../../types/workbook';

export { pakistanDay, parsePsxScreener } from '../../../../functions/psxQuoteInputs.mjs';

/** Adds live observations to the rendered workbook without persisting them
 * into the user's manual price history. A newer manual observation wins. */
export function applyLivePsx(workbook: PSXWorkbook, shared: Record<string, PricePoint[]>): PSXWorkbook {
  const marketPrices = { ...workbook.marketPrices };
  const priceHistory = { ...workbook.priceHistory };
  for (const [ticker, points] of Object.entries(shared)) {
    const valid = points.filter(point => Number.isFinite(point.price) && point.price > 0 && Number.isFinite(Date.parse(point.time || point.date)));
    if (!valid.length) continue;
    const manual = workbook.priceHistory[ticker] || [];
    const latestLive = valid.reduce((a, b) => Date.parse(a.time || a.date) >= Date.parse(b.time || b.date) ? a : b);
    const latestManual = manual.reduce<PricePoint | null>((latest, point) => !latest || Date.parse(point.time || point.date) >= Date.parse(latest.time || latest.date) ? point : latest, null);
    priceHistory[ticker] = [...valid, ...manual].sort((a, b) => Date.parse(a.time || a.date) - Date.parse(b.time || b.date));
    if (!latestManual || Date.parse(latestLive.time || latestLive.date) > Date.parse(latestManual.time || latestManual.date)) marketPrices[ticker] = latestLive.price;
  }
  return { ...workbook, marketPrices, priceHistory };
}
