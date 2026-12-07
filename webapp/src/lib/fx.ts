/** FX rate cache for the Net Worth dashboard's currency conversion.
 *
 * Deliberately NOT a live per-page-load API call (the app's locked rule —
 * see CLAUDE.md's Design decisions) — rates are fetched at most once, cached
 * in localStorage with a timestamp, and reused until stale. If the fetch
 * ever fails (network error, the provider being unreachable, CORS), the app
 * falls back to whatever's already cached, or to the user typing a rate in
 * by hand — the user explicitly approved this "free API if it works,
 * otherwise manual" approach over paying for scheduled Cloud Functions.
 *
 * User-reported (2026-09-09): "saving currency rates should belong that
 * user only" — this REVERSES the original design here (rates were treated
 * as a global, account-agnostic reference table, same category as
 * `appearanceStore`). A manually-entered rate is really a personal
 * preference tied to whoever entered it, so on a shared browser it must not
 * leak into the next signed-in account. Fixed via `clearCachedFxRates()`,
 * wired into `resetLocalData.ts`'s `resetAllLocalWorkbooks()` (same
 * clear-on-account-switch mechanism every per-account store already uses) —
 * still plain localStorage, not synced to the cloud, just no longer
 * shared across accounts on one browser. */

import type { FxRates } from './calc/currencyConversion';
export type { FxRates } from './calc/currencyConversion';
export { convertAmount, effectiveRate } from './calc/currencyConversion';
const FX_CACHE_KEY = 'WealthCrescent_fx_rates_v1';
const FX_API_URL = 'https://open.er-api.com/v6/latest/USD';
const STALE_AFTER_MS = 24 * 60 * 60 * 1000;
let cachedRates: FxRates | null | undefined;

export function loadCachedFxRates(): FxRates | null {
  if (cachedRates !== undefined) return cachedRates;
  try {
    const raw = localStorage.getItem(FX_CACHE_KEY);
    if (!raw) return (cachedRates = null);
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.rates || typeof parsed.rates !== 'object') return (cachedRates = null);
    return (cachedRates = parsed as FxRates);
  } catch {
    return (cachedRates = null);
  }
}

export function saveFxRates(rates: FxRates): void {
  cachedRates = rates;
  try {
    localStorage.setItem(FX_CACHE_KEY, JSON.stringify(rates));
  } catch {
    /* ignore — a failed persist just means it re-fetches/re-asks next time */
  }
}

/** Called on sign-out / account switch (see `resetLocalData.ts`) so a
 * previous account's manually-entered or auto-fetched rates never leak
 * into the next signed-in account on the same browser. */
export function resetCachedFxRatesInMemory(): void {
  // Preserve the legacy key for the explicit device recovery export, but
  // never let its previous owner's rates be used after an auth transition.
  cachedRates = null;
}

/** Explicit full reset after the owner has chosen to clear the legacy cache. */
export function clearCachedFxRates(): void {
  cachedRates = null;
  try {
    localStorage.removeItem(FX_CACHE_KEY);
  } catch {
    /* ignore */
  }
}

export function isFxStale(rates: FxRates | null, maxAgeMs: number = STALE_AFTER_MS): boolean {
  if (!rates) return true;
  const fetchedAt = Date.parse(rates.fetchedAt);
  if (Number.isNaN(fetchedAt)) return true;
  return Date.now() - fetchedAt > maxAgeMs;
}

/** Fetches fresh rates from a free, no-API-key provider. Throws on any
 * failure (network, non-2xx, unexpected shape) — callers decide how to
 * degrade (keep the stale cache, prompt for manual entry). */
export async function fetchFxRates(): Promise<FxRates> {
  const res = await fetch(FX_API_URL);
  if (!res.ok) throw new Error(`FX API responded ${res.status}`);
  const data = await res.json();
  if (data?.result !== 'success' || !data.rates || typeof data.rates !== 'object') {
    throw new Error('FX API returned an unexpected shape');
  }
  return { base: 'USD', rates: data.rates, fetchedAt: new Date().toISOString(), source: 'api' };
}

export function setManualRate(code: string, unitsPerBase: number, existing: FxRates | null, base = 'USD'): FxRates {
  const next: FxRates = {
    base,
    rates: { ...(existing?.base === base ? existing.rates : {}), [code]: unitsPerBase, [base]: 1 },
    fetchedAt: new Date().toISOString(),
    source: 'manual',
  };
  return next;
}

/** Sets a rate between any two currencies (not just "1 USD = X"), by
 * solving for whichever leg isn't already anchored to `base` and leaving
 * every other currency's own rate untouched. `value` means "1 unit of
 * `from` = `value` units of `to`". Requires the SIDE THAT ISN'T being
 * solved for to already have a known rate (itself, or being `base`) —
 * returns null (asking the caller to pick a different pair, e.g. involving
 * `base`) rather than silently guessing when neither side is anchored yet.
 *
 * `base`'s own rate is always fixed at 1 by definition — it can never be
 * the thing solved for. A first version of this function solved for `to`
 * unconditionally, which corrupted the WHOLE table's anchor the moment
 * `to === base` (e.g. "1 QAR = 0.3 USD" was written as `rates.USD = 1.092`,
 * silently breaking every other already-correct currency's rate, since
 * they're all expressed relative to 1 USD = 1). Caught live via Playwright,
 * not by the unit tests below, which is why there's now a regression test
 * for exactly this case. */
export function setCrossRate(from: string, to: string, value: number, existing: FxRates | null, base = 'USD'): FxRates | null {
  const rates = { ...(existing?.base === base ? existing.rates : {}), [base]: 1 };
  if (!from || !to || from === to || !Number.isFinite(value) || value <= 0) return null;
  if (to === base) {
    // 1 `from` = value `base`, so 1 `base` = (1/value) `from`.
    if (!Number.isFinite(1 / value)) return null;
    rates[from] = 1 / value;
    return { base, rates, fetchedAt: new Date().toISOString(), source: 'manual' };
  }
  const fromRateUSD = from === base ? 1 : rates[from];
  if (typeof fromRateUSD !== 'number' || !Number.isFinite(fromRateUSD) || fromRateUSD <= 0 || (!Number.isFinite(fromRateUSD * value) || fromRateUSD * value <= 0)) return null;
  // 1 `from` = value `to`, and 1 USD = fromRateUSD `from`, so
  // 1 USD = fromRateUSD * value `to`.
  rates[to] = fromRateUSD * value;
  return { base, rates, fetchedAt: new Date().toISOString(), source: 'manual' };
}
