import { useEffect } from 'react';
import { limitToLast, onValue, orderByChild, query, ref } from 'firebase/database';
import { db } from './client';
import { useWorkbookStore } from '../../store/workbookStore';
import { useQseFeed } from '../../features/qse/hooks/useLiveQseWorkbook';
import { normalizeQseLivePrices, qseLivePricePath, QSE_LIVE_PRICE_LIMIT, selectQseLivePriceTickers } from '../stockData/qsePrices';

export function useLiveQseSync(uid?: string) {
  const workbook = useWorkbookStore(s => s.workbook);
  const key = selectQseLivePriceTickers(workbook).join('|');
  useEffect(()=>{
    useQseFeed.setState({points:{},error:''});
    if (!db || !uid || !key) return;
    const stops = key.split('|').map(ticker => onValue(query(ref(db!,qseLivePricePath(ticker)),orderByChild('time'),limitToLast(QSE_LIVE_PRICE_LIMIT)),snap=>{
      const points = normalizeQseLivePrices(snap.val());
      useQseFeed.setState(state=>({points:{...state.points,[ticker]:points},error:''}));
    },error=>useQseFeed.setState(state=>({points:{...state.points,[ticker]:[]},error:error.message}))));
    return ()=>{stops.forEach(stop=>stop());useQseFeed.setState({points:{},error:''});};
  },[uid,key]);
}
