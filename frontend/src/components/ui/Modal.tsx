import React, { useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Dialog } from 'radix-ui';
import type { ModalProps } from '../../types';
import { Icon } from './Icon';

export const Modal: React.FC<ModalProps> = ({ isOpen, onClose, title, role = 'dialog', children, className = 'max-w-md' }) => {
  const backdropRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  // Start on the first field, or on the dialog itself when it has none
  const handleOpenAutoFocus = (event: Event) => {
    event.preventDefault();
    openerRef.current = document.activeElement as HTMLElement | null;
    const panel = event.currentTarget as HTMLElement;
    (panel.querySelector<HTMLElement>('input:not([type="file"])') ?? panel).focus();
  };

  // Radix returns focus to a Dialog.Trigger, and these dialogs open from state instead
  const handleCloseAutoFocus = (event: Event) => {
    event.preventDefault();
    openerRef.current?.focus();
  };

  // Close for the backdrop only: not for its scrollbar, or a toast on top of it
  const handlePointerDownOutside = (event: Event) => {
    if (event.target !== backdropRef.current) event.preventDefault();
  };

  return (
    <Dialog.Root open={isOpen} onOpenChange={open => !open && onClose()}>
      <AnimatePresence>
        {isOpen && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay forceMount asChild>
              <motion.div
                className="fixed inset-0 z-50 overflow-y-auto bg-black/50"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
              >
                <div ref={backdropRef} className="flex min-h-full items-center justify-center p-4">
                  <Dialog.Content
                    forceMount
                    role={role}
                    aria-describedby={undefined}
                    onOpenAutoFocus={handleOpenAutoFocus}
                    onCloseAutoFocus={handleCloseAutoFocus}
                    onPointerDownOutside={handlePointerDownOutside}
                    className={`w-full rounded-xl border border-border bg-surface shadow-(--shadow) outline-none ${className}`}
                  >
                    <div className="flex items-center justify-between gap-4 px-6 pt-5">
                      <Dialog.Title className="text-xl">{title}</Dialog.Title>
                      <Dialog.Close className="btn-ghost -mr-2.5" aria-label="Close">
                        <Icon name="close" size={18} />
                      </Dialog.Close>
                    </div>
                    {children}
                  </Dialog.Content>
                </div>
              </motion.div>
            </Dialog.Overlay>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
};
