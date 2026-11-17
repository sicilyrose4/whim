import { useSyncExternalStore } from 'react';

/** An in-app "are you sure?" (window.confirm is blocked in some frames and looks out of place anyway). */
export interface Ask {
  title: string;
  body?: string;
  yes: string;
  no?: string;
  danger?: boolean;
  resolve: (ok: boolean) => void;
}

let current: Ask | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function askConfirm(ask: Omit<Ask, 'resolve'>): Promise<boolean> {
  current?.resolve(false);
  return new Promise((resolve) => {
    current = {
      ...ask,
      resolve: (ok) => {
        current = null;
        emit();
        resolve(ok);
      },
    };
    emit();
  });
}

export const useAsk = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
