// Read identified last-price cells on The Group market-watch page and
// return the prices and scrape diagnostics to the extension worker.

const STORAGE_KEY = 'scrapeConfig';
let auditRows = [];
function captureRaw(row, ticker, price, selected = {}, priceKey = null, range) {
  const cells = Array.from(row.querySelectorAll('[col-id], td, th, [role="gridcell"]'));
  const source = cells.length ? cells : Array.from(row.children);
  const raw = source.map((cell, index) => ({ key: cell.getAttribute('col-id') || cell.getAttribute('data-field') || 'column_' + (index + 1), value: cell.textContent || '' }));
  auditRows.push({ ticker, price, priceKey, accepted: !!ticker && priceInRange(price, range) && TICKER_LIKE.test(ticker), raw, selected });
}

/** A QSE ticker is 2-6 uppercase letters (occasionally digits appear on
 * some exchanges, so allow them too) — used by the heuristic fallback to
 * decide "does this cell look like a ticker symbol." */
const TICKER_LIKE = /^[A-Z][A-Z0-9]{1,5}$/;

/** A price cell: a plain decimal number, optionally with thousands
 * separators, optionally negative (for a change column, not price itself,
 * but the same parser is reused for both). */
const NUMBER_LIKE = /^-?[\d,]+(\.\d+)?$/;

function parseNumber(text) {
  if (!text) return null;
  const cleaned = text.replace(/,/g, '').trim();
  if (!NUMBER_LIKE.test(cleaned)) return null;
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : null;
}

function cellText(el) {
  return (el?.textContent || '').trim();
}

function priceInRange(price, range) {
  return Number.isFinite(price) && price > 0 && price >= range.minPrice && price <= range.maxPrice;
}

function scrapeTables(range) {
  const out = [];
  for (const table of document.querySelectorAll('table')) {
    const headers = Array.from(table.tHead?.rows[0]?.cells || []);
    const names = headers.map(cell => cellText(cell).toLowerCase().replace(/[^a-z]/g, ''));
    const tickerIndex = names.findIndex(name => ['symbol', 'ticker', 'securitysymbol'].includes(name));
    const priceIndex = names.findIndex(name => ['lastprice', 'lasttradedprice', 'ltp'].includes(name));
    if (tickerIndex < 0 || priceIndex < 0 || headers.some(cell => cell.colSpan !== 1 || cell.rowSpan !== 1)) continue;
    for (const body of table.tBodies) for (const row of body.rows) {
      if (row.cells.length !== headers.length || Array.from(row.cells).some(cell => cell.colSpan !== 1 || cell.rowSpan !== 1)) continue;
      const ticker = cellText(row.cells[tickerIndex]).toUpperCase();
      const price = parseNumber(cellText(row.cells[priceIndex]));
      const priceKey = names[priceIndex];
      captureRaw(row, ticker, price, {}, priceKey, range);
      if (TICKER_LIKE.test(ticker) && priceInRange(price, range)) out.push({ ticker, price, priceKey, raw: auditRows.at(-1).raw });
    }
  }
  return out;
}

/** Finds the first cell in `row` whose `col-id` attribute matches one of
 * `colIds`, tried in order — used by `scrapeAgGrid()` below to look up a
 * named column (e.g. "the real Last Price cell") regardless of where it
 * sits in the row's own DOM/column order. */
function firstMatchingCell(row, colIds) {
  for (const id of colIds) {
    const el = row.querySelector(`[col-id="${id}"]`);
    if (el) return el;
  }
  return null;
}

function readHighLow(row) {
  const cell = firstMatchingCell(row, ['highLow']);
  const result = { dayHigh: null, dayLow: null, highLowKey: cell ? 'highLow' : null, highLowRaw: [], rangeError: '' };
  if (!cell) return result;
  // The cell's textContent can concatenate the two prices without a separator.
  const spans = Array.from(cell.querySelectorAll('span')).filter(span => !span.querySelector('span'));
  result.highLowRaw = spans.map(span => span.textContent || '');
  if (result.highLowRaw.length !== 2) { result.rangeError = 'Expected two highLow price spans (High, Low).'; return result; }
  const [high, low] = result.highLowRaw.map(parseNumber);
  if (high === null || low === null || high <= 0 || low <= 0 || high < low) { result.rangeError = 'Invalid daily high/low pair.'; return result; }
  result.dayHigh = high; result.dayLow = low;
  return result;
}

/** Match the actual last-price column, regardless of its visual position. */
function scrapeAgGrid(range = configuredPriceRange()) {
  const rows = document.querySelectorAll('[role="row"][row-id]');
  const out = [];
  const seen = new Set();
  for (const row of rows) {
    let ticker = (row.getAttribute('row-id') || '').trim().toUpperCase();
    if (!ticker) {
      const symbolEl = firstMatchingCell(row, ['symbol']);
      ticker = cellText(symbolEl).toUpperCase();
    }
    if (!ticker || seen.has(ticker)) continue;
    const priceEl = firstMatchingCell(row, ['lastPrice', 'lastTradedPrice', 'ltp']);
    const price = parseNumber(cellText(priceEl));
    const extrema = readHighLow(row);
    captureRaw(row, ticker, price, { price: priceEl?.textContent || '' }, priceEl?.getAttribute('col-id') || null, range);
    Object.assign(auditRows[auditRows.length - 1], extrema);
    if (!TICKER_LIKE.test(ticker) || !priceInRange(price, range)) continue;
    const nameEl = firstMatchingCell(row, ['name', 'companyName', 'securityName']);
    const changeEl = firstMatchingCell(row, ['changePercent', 'change', 'changePct']);
    seen.add(ticker);
    out.push({
      ticker,
      price,
      ...extrema,
      priceKey: auditRows[auditRows.length - 1]?.priceKey || null,
      raw: auditRows[auditRows.length - 1]?.raw || [],
      changePct: changeEl ? parseNumber(cellText(changeEl)) : null,
      name: nameEl ? cellText(nameEl) : null,
    });
  }
  return out;
}

function scrapeHeuristic(range = { minPrice: 0, maxPrice: 30 }) {
  const grid = scrapeAgGrid(range);
  if (grid.length) return grid;
  const seen = new Set();
  return scrapeTables(range).filter(row => {
    if (seen.has(row.ticker)) return false;
    seen.add(row.ticker);
    return true;
  });
}

function configuredPriceRange(cfg) {
  const minPrice = Number(cfg?.minPrice ?? 0), maxPrice = Number(cfg?.maxPrice ?? 30);
  return Number.isFinite(minPrice) && Number.isFinite(maxPrice) && minPrice >= 0 && maxPrice > minPrice
    ? { minPrice, maxPrice } : { minPrice: 0, maxPrice: 30 };
}

async function scrapePrices(overrideConfig) {
  auditRows = [];
  let cfg = overrideConfig || {};
  if (!overrideConfig) {
    try {
      const stored = await chrome.storage.local.get(STORAGE_KEY);
      cfg = stored[STORAGE_KEY] || {};
    } catch (e) {
      // storage unavailable for some reason — fall through to heuristic
    }
  }
  const rows = scrapeHeuristic(configuredPriceRange(cfg));
  return { rows, strategy: 'heuristic', auditRows };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'SCRAPE_NOW') {
    // `message.config`, when present, is an UNSAVED draft configuration from the
    // Options page's "Test scrape" button. The regular background-driven cycle never
    // sets this, so it always reads the saved config from storage instead.
    scrapePrices(message.config)
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((e) => sendResponse({ ok: false, error: String(e && e.message ? e.message : e) }));
    return true; // async response
  }
  return undefined;
});

// Page timers provide sub-30-second collection while the worker can sleep.
// Observe rendered prices rather than unrelated DOM updates or animations.
if (typeof MutationObserver !== 'undefined') {
  let liveConfig = {}, range = configuredPriceRange(), timer, pending, lastPrices = '';
  function priceSignature() {
    const previousAudit = auditRows;
    auditRows = [];
    try { return JSON.stringify(scrapeHeuristic(range).map(row => [row.ticker, row.price]).sort((a, b) => a[0].localeCompare(b[0]))); }
    finally { auditRows = previousAudit; }
  }
  async function notify(reason) {
    if (liveConfig.scrapingEnabled === false) return;
    try { await chrome.runtime.sendMessage({ type: 'PAGE_SCRAPE_TRIGGER', reason }); }
    catch (_) { /* Reload the market tab after replacing the extension. */ }
  }
  async function configureLiveScraping() {
    const stored = await chrome.storage.local.get(['syncConfig', STORAGE_KEY]);
    liveConfig = { scrapingEnabled: true, scrapeIntervalSeconds: 0, scrapeOnPriceChange: true, ...stored.syncConfig };
    range = configuredPriceRange(stored[STORAGE_KEY]);
    clearInterval(timer);
    clearTimeout(pending); pending = undefined;
    lastPrices = priceSignature();
    const seconds = Number(liveConfig.scrapeIntervalSeconds);
    if (liveConfig.scrapingEnabled && seconds > 0 && seconds < 30) timer = setInterval(() => notify('interval'), Math.max(100, seconds * 1000));
    if (liveConfig.scrapingEnabled && liveConfig.scrapeOnPriceChange) notify('price');
  }
  new MutationObserver(() => {
    if (!liveConfig.scrapingEnabled || !liveConfig.scrapeOnPriceChange || pending !== undefined) return;
    pending = setTimeout(() => {
      pending = undefined;
      const prices = priceSignature();
      if (prices !== lastPrices) { lastPrices = prices; notify('price'); }
    }, 0);
  }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['value', 'data-value'] });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && (changes.syncConfig || changes.scrapeConfig)) configureLiveScraping().catch(() => {});
  });
  configureLiveScraping().catch(() => {});
}
