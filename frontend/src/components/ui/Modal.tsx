import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import type { ModalProps } from '../../types';
import { Icon } from './Icon';

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled)';

const ModalPanel: React.FC<Omit<ModalProps, 'isOpen'>> = ({ onClose, title, children, className = 'max-w-md' }) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Move focus into the dialog, keep it there, and give it back on close
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    (panel?.querySelector<HTMLElement>('input:not([type="file"])') ?? panel)?.focus();
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation(); // Close the dialog only, not what is behind it
        onCloseRef.current();
      }
      if (event.key !== 'Tab' || !panel) return;

      const items = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(item => item.offsetParent);
      const edge = event.shiftKey ? items[0] : items[items.length - 1];
      const inside = panel.contains(document.activeElement);
      if (!inside || document.activeElement === edge || document.activeElement === panel) {
        event.preventDefault();
        (event.shiftKey ? items[items.length - 1] : items[0])?.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
      document.body.style.overflow = '';
      opener?.focus();
    };
  }, []);

  return (
    <motion.div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/50"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
    >
      <div
        className="flex min-h-full items-center justify-center p-4"
        onMouseDown={event => {
          if (event.target === event.currentTarget) onClose();
        }}
      >
        <div
          ref={panelRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className={`w-full rounded-xl border border-border bg-surface shadow-(--shadow) outline-none ${className}`}
        >
          <div className="flex items-center justify-between gap-4 px-6 pt-5">
            <h2 className="text-xl">{title}</h2>
            <button onClick={onClose} className="btn-ghost -mr-2.5" aria-label="Close">
              <Icon name="close" size={18} />
            </button>
          </div>
          {children}
        </div>
      </div>
    </motion.div>
  );
};

export const Modal: React.FC<ModalProps> = ({ isOpen, ...props }) =>
  createPortal(<AnimatePresence>{isOpen && <ModalPanel {...props} />}</AnimatePresence>, document.body);
