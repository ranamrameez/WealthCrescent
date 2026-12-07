import { useEffect, useState } from 'react';
import { onValue, ref, update } from 'firebase/database';
import { db } from '../../../lib/firebase/client';
import { useAuthState } from '../../../lib/firebase/useAuthState';

const clean = (value: unknown, psx = false): string[] => [...new Set((Array.isArray(value) ? value : []).filter((ticker): ticker is string =>
  typeof ticker === 'string' && (psx ? /^[A-Z0-9][A-Z0-9-]{0,15}$/ : /^[A-Z][A-Z0-9]{1,5}$/).test(ticker)))].sort();

export function useMarketFavourites(market: 'qse' | 'psx' = 'qse') {
  const { user, authResolved } = useAuthState();
  const owner = (market === 'psx' ? 'psx:' : '') + (user?.uid || 'guest');
  const field = market === 'qse' ? 'chartFavourites' : 'psxChartFavourites';
  const [state, setState] = useState<{ owner: string; tickers: string[]; ready: boolean; error: string }>({ owner: '', tickers: [], ready: false, error: '' });

  useEffect(() => {
    let disposed = false;
    setState({ owner, tickers: [], ready: !user || !authResolved, error: '' });
    if (!db || !user || !authResolved) return;
    const stop = onValue(ref(db, 'users/' + user.uid + '/extensionConfigs/' + field), snapshot => {
      if (!disposed) setState({ owner, tickers: clean(snapshot.val(), market === 'psx'), ready: true, error: '' });
    }, error => {
      if (!disposed) setState(current => ({ ...current, owner, ready: true, error: 'Favourites could not be loaded from cloud: ' + error.message }));
    });
    return () => { disposed = true; stop(); };
  }, [owner, user?.uid, authResolved, field, market]);

  const tickers = state.owner === owner ? state.tickers : [];
  const toggle = async (ticker: string) => {
    const next = clean(tickers.includes(ticker) ? tickers.filter(value => value !== ticker) : [...tickers, ticker], market === 'psx');
    setState({ owner, tickers: next, ready: true, error: '' });
    if (!user || !db) return;
    try {
      await update(ref(db, 'users/' + user.uid + '/extensionConfigs'), { [field]: next });
      if (user.uid !== useAuthState.getState?.().user?.uid) return;
    } catch (error) {
      setState(current => current.owner === owner ? { ...current, tickers, error: 'Favourites could not be saved to cloud: ' + (error instanceof Error ? error.message : String(error)) } : current);
    }
  };
  return { favourites: new Set(tickers), toggle, ready: state.owner === owner && state.ready, error: state.owner === owner ? state.error : '' };
}
