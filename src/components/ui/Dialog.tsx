'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Button, IconButton } from './Button';

/**
 * <dialog> bawaan: jebakan fokus, Esc, dan latar inert ditangani browser.
 * Mobile: bottom sheet. Desktop: modal tengah atau panel samping.
 */
export function Dialog({
  open,
  onClose,
  title,
  children,
  footer,
  bentuk = 'modal',
  lebar,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  bentuk?: 'modal' | 'panel';
  lebar?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const asal = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = asal;
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className={cn(
        'fixed m-0 max-w-none border-0 bg-card p-0 text-foreground shadow-modal',
        'bottom-0 left-0 right-0 top-auto max-h-[88dvh] w-full rounded-t-sheet',
        bentuk === 'modal' &&
          'desktop:bottom-auto desktop:left-1/2 desktop:right-auto desktop:top-1/2 desktop:max-h-[88dvh] desktop:w-[32rem] desktop:-translate-x-1/2 desktop:-translate-y-1/2 desktop:rounded-modal',
        bentuk === 'panel' &&
          'desktop:bottom-0 desktop:left-auto desktop:right-0 desktop:top-0 desktop:h-dvh desktop:max-h-none desktop:w-[30rem] desktop:rounded-none desktop:rounded-l-modal',
        lebar,
      )}
    >
      {open && (
        <div className={cn('flex max-h-[88dvh] flex-col', bentuk === 'panel' ? 'desktop:h-full desktop:max-h-none' : '')}>
          <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-3">
            <h2 id={id} className="pt-2 text-h2 font-semibold">
              {title}
            </h2>
            <IconButton icon={X} label="Tutup" onClick={onClose} />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
          {footer && <div className="border-t border-border px-5 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}

/** Dialog konfirmasi: kiri "Kembali", kanan aksi. */
export function DialogKonfirmasi({
  open,
  onClose,
  title,
  children,
  aksi,
  kembali = 'Kembali',
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  aksi: ReactNode;
  kembali?: string;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" icon={ArrowLeft} onClick={onClose}>
            {kembali}
          </Button>
          {aksi}
        </div>
      }
    >
      {children}
    </Dialog>
  );
}
