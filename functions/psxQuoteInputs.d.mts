interface ScreenerPayload {
  data?: unknown;
  meta?: { timestamp?: unknown };
}

interface PsxQuotePoint {
  date: string;
  time: string;
  price: number;
  provider: 'psxdata' | 'psx-investors' | 'psx-lens';
}

export function psxDatasetCachePath(path: string): string;
export function decodePsxDataset(entry: { payload: string; fetchedAt: number }): {
  data: unknown;
  meta: { timestamp: string; cached?: boolean; count?: number };
  stale?: boolean;
};
export function fetchPsxQuotePayload<T>(loadDataset: (path: string) => Promise<T>): Promise<T>;
export function parsePsxScreener(payload: ScreenerPayload, fallbackTime?: string): Record<string, PsxQuotePoint[]>;
export function pakistanDay(time: string): string;
export function readPsxQuotePoints(db: {
  ref(path: string): { get(): Promise<{ val(): unknown }> };
}): Promise<Record<string, PsxQuotePoint[]>>;
