import React, { useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Dialog } from 'radix-ui';
import type { ModalProps } from '../../types';
import { Icon } from './Icon';

export const Modal: React.FC<ModalProps> = ({ isOpen, onClose, title, role = 'dialog', children, className = 'max-w-md' }) => {
  const openerRef = useRef<HTMLElement | null>(null);

  // Start on the field marked data-autofocus, else the first field, else the dialog itself
  const handleOpenAutoFocus = (event: Event) => {
    event.preventDefault();
    openerRef.current = document.activeElement as HTMLElement | null;
    const panel = event.currentTarget as HTMLElement;
    const field = panel.querySelector<HTMLElement>('input[data-autofocus]')
      ?? panel.querySelector<HTMLElement>('input:not([type="file"])');
    (field ?? panel).focus();
  };

  // Radix returns focus to a Dialog.Trigger, and these dialogs open from state instead
  const handleCloseAutoFocus = (event: Event) => {
    event.preventDefault();
    openerRef.current?.focus();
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
                {/* Close from here, not from Radix's outside press: that also fires for the scrollbar and for
                    toasts, and misses a press made before its delayed listener is attached */}
                <div
                  className="flex min-h-full items-center justify-center p-4"
                  onMouseDown={event => {
                    if (event.target === event.currentTarget) onClose();
                  }}
                >
                  <Dialog.Content
                    forceMount
                    role={role}
                    aria-describedby={undefined}
                    onOpenAutoFocus={handleOpenAutoFocus}
                    onCloseAutoFocus={handleCloseAutoFocus}
                    onPointerDownOutside={event => event.preventDefault()}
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
