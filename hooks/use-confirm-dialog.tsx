'use client';

import { useState, useSyncExternalStore } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface ConfirmOptions {
  title: string;
  description: string;
  confirmText?: string;
  cancelText?: string;
  /** Red confirm button: for deleting or removing something. */
  destructive?: boolean;
}

interface ConfirmState {
  open: boolean;
  options: ConfirmOptions | null;
}

/** One small store per hook instance: the open state plus the pending answer. */
function createConfirmStore() {
  let state: ConfirmState = { open: false, options: null };
  let resolver: ((value: boolean) => void) | null = null;
  const listeners = new Set<() => void>();
  const set = (next: ConfirmState) => {
    state = next;
    listeners.forEach((listener) => listener());
  };
  const settle = (value: boolean) => {
    resolver?.(value);
    resolver = null;
  };
  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    get: () => state,
    ask(options: ConfirmOptions): Promise<boolean> {
      // A second question while one is open answers the first with "no".
      settle(false);
      return new Promise((resolve) => {
        resolver = resolve;
        set({ open: true, options });
      });
    },
    answer(value: boolean) {
      settle(value);
      set({ ...state, open: false });
    },
  };
}

type ConfirmStore = ReturnType<typeof createConfirmStore>;

function makeConfirmDialog(store: ConfirmStore) {
  return function ConfirmDialog() {
    const { open, options } = useSyncExternalStore(store.subscribe, store.get, store.get);
    return (
      <AlertDialog
        open={open}
        onOpenChange={(next) => {
          // Cancel, Escape and clicking outside all count as "no".
          if (!next) store.answer(false);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{options?.title}</AlertDialogTitle>
            {options?.description && <AlertDialogDescription>{options.description}</AlertDialogDescription>}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{options?.cancelText || 'Cancel'}</AlertDialogCancel>
            <AlertDialogAction
              variant={options?.destructive ? 'destructive' : 'default'}
              onClick={() => store.answer(true)}
            >{options?.confirmText || 'Confirm'}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    );
  };
}

/**
 * Simple confirmation dialog hook following DRY principle.
 * Replaces window.confirm() with a typed, styled component.
 *
 * `ConfirmDialog` is created once per hook instance, so an open dialog is not
 * remounted when the page re-renders (an Apollo result, a poll). Remounting
 * used to reset keyboard focus and could swallow a click on the old buttons.
 */
export function useConfirmDialog() {
  const [store] = useState(createConfirmStore);
  const [ConfirmDialog] = useState(() => makeConfirmDialog(store));
  return { confirm: store.ask, ConfirmDialog };
}
