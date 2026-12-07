import { useState } from 'react';

/** Form convenience only. The last choice lives for this mounted form and is never persisted on the device. */
export function useLastCurrency(_key: string, fallback: string): [string, (currency: string) => void] {
  const [currency, setCurrency] = useState(fallback);
  return [currency, setCurrency];
}
