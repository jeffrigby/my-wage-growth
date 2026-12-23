import React from 'react';
import { Dialog } from 'radix-ui';
import { Modal } from './Modal';

interface ConfirmDialogProps {
  isOpen: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  title: string;
  message: string;
  confirmText: string;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({ isOpen, onConfirm, onCancel, title, message, confirmText }) => (
  <Modal isOpen={isOpen} onClose={onCancel} title={title} role="alertdialog" className="max-w-sm">
    <div className="px-6 pt-2 pb-6">
      <Dialog.Description className="text-secondary">{message}</Dialog.Description>
      <div className="mt-6 flex justify-end gap-3">
        <button onClick={onCancel} className="btn-secondary">Cancel</button>
        <button onClick={onConfirm} className="btn-danger">{confirmText}</button>
      </div>
    </div>
  </Modal>
);
