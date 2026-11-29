import { useState } from 'react';
import { create } from 'zustand';
import { Modal } from './Modal';

interface ConfirmOptions {
  confirmLabel?: string;
  choices?: { key: string; label: string }[];
  onConfirmedChoices?: (keys: string[]) => void;
}

interface ConfirmState {
  message: string | null;
  options?: ConfirmOptions;
  title: string;
  resolve: ((v: boolean) => void) | null;
}

const useConfirmStore = create<ConfirmState>(() => ({ message: null, title: 'Confirm', resolve: null }));

/** In-app replacement for `window.confirm()` — native dialogs are blocked
 * or auto-dismissed in some browsers/webviews (this is what caused the
 * "stuck on login" bug: clicking "Continue without an account" opened a
 * confirm() that never resolved true, so the click appeared to do
 * nothing). Use this everywhere a destructive/one-way action needs
 * confirmation instead. */
export function confirmDialog(message: string, title = 'Confirm', options?: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    useConfirmStore.setState({ message, title, resolve, options });
  });
}

export function ConfirmDialogHost() {
  const state = useConfirmStore();
  return state.message ? <ConfirmContent key={state.message} {...state} /> : null;
}

function ConfirmContent({ message, title, resolve, options }: ConfirmState) {
  const [selected, setSelected] = useState<string[]>([]);

  const close = (result: boolean) => {
    if (result) options?.onConfirmedChoices?.(selected);
    resolve?.(result);
    useConfirmStore.setState({ message: null, resolve: null, options: undefined });
  };

  return (
    <Modal title={title} onClose={() => close(false)} zIndex={300} manageFocus={!!options?.choices?.length}>
      <p style={{ whiteSpace: 'pre-line' }}>{message}</p>
      {options?.choices?.map(({ key, label }) => <label key={key} className="row gap-sm">
        <input type="checkbox" checked={selected.includes(key)} onChange={event => setSelected(keys =>
          event.target.checked ? [...keys, key] : keys.filter(item => item !== key),
        )} />
        {label}
      </label>)}
      <div className="row" style={{ gap: 8, justifyContent: 'flex-end', marginTop: 12 }}>
        <button className="btn secondary" onClick={() => close(false)}>
          Cancel
        </button>
        <button className="btn" onClick={() => close(true)}>
          {options?.confirmLabel ?? 'Confirm'}
        </button>
      </div>
    </Modal>
  );
}
