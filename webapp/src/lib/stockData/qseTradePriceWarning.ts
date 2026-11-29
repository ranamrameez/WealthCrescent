import { tradePriceDeviationPct } from '../calc/tradeValidation';
import { toInstantMs } from '../datetime';
import { fmtQSEPrice } from '../format';
import type { PricePoint, Workbook } from '../../types/workbook';

export const QSE_WARNING_QUOTE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

function ageLabel(age: number) {
  const minutes = Math.floor(age / 60_000);
  if (minutes < 1) return 'less than a minute old';
  if (minutes < 60) return `${minutes} min old`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours} h old` : `${Math.floor(hours / 24)} d old`;
}

export function qseTradePriceWarning(
  entered: { ticker: string; price: number },
  workbook: Pick<Workbook, 'priceHistory' | 'transactions' | 'settings'>,
  shared: Record<string, PricePoint[]>,
  now = Date.now(),
) {
  const ticker = entered.ticker.trim().toUpperCase();
  if (workbook.settings.priceWarningMutedTickers?.includes(ticker)) return null;
  const threshold = workbook.settings.tradePriceDeviationPct ?? 10;
  const quotes = [
    ...(workbook.priceHistory[ticker] ?? []).map(point => ({ point, source: 'saved QSE price' })),
    ...(shared[ticker] ?? []).map(point => ({ point, source: 'shared QSE feed' })),
  ].map(({ point, source }) => ({ price: point.price, at: Date.parse(point.time ?? ''), source }))
    .filter(quote => quote.price > 0 && Number.isFinite(quote.price) && Number.isFinite(quote.at) && quote.at <= now)
    .sort((a, b) => b.at - a.at);
  const quote = quotes[0];
  const fresh = quote && now - quote.at <= QSE_WARNING_QUOTE_MAX_AGE_MS;
  const trades = fresh ? [] : workbook.transactions
    .filter(trade => trade.ticker.trim().toUpperCase() === ticker && !trade.isPending && Number.isFinite(trade.price) && trade.price > 0)
    .map(trade => ({ trade, at: toInstantMs(trade.date, trade.time, trade.timezone) }))
    .filter(({ at }) => Number.isFinite(at) && at <= now)
    .sort((a, b) => b.trade.date.localeCompare(a.trade.date)
      || (b.trade.accountingOrder ?? b.trade.perTickerIndex ?? b.trade.seq ?? 0) - (a.trade.accountingOrder ?? a.trade.perTickerIndex ?? a.trade.seq ?? 0)
      || b.at - a.at);
  const last = trades[0];
  const reference = fresh ? quote : last && { price: last.trade.price, at: last.at, source: 'last executed trade in this broker ledger' };
  if (!reference) return null;
  const deviation = tradePriceDeviationPct(entered.price, reference.price);
  if (deviation === null || Math.abs(deviation) <= threshold) return null;
  const reason = fresh ? '' : quote
    ? ` The ${quote.source} is stale (${ageLabel(now - quote.at)}); using your ledger instead.`
    : ' No timestamped market quote is available; using your ledger instead.';
  const age = !fresh && !last?.trade.time
    ? `dated ${last?.trade.date}, approximately ${ageLabel(now - reference.at)}`
    : ageLabel(now - reference.at);
  return {
    ticker,
    text: `${ticker}: entered ${fmtQSEPrice(entered.price)} QAR vs ${fmtQSEPrice(reference.price)} QAR (${deviation > 0 ? '+' : ''}${deviation.toFixed(1)}%). Reference: ${reference.source}, ${age}.${reason}`,
  };
}
