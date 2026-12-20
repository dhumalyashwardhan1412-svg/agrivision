import React, { useId, useRef } from 'react';
import { X } from 'lucide-react';
import clsx from 'clsx';
import { useDialogAccessibility } from '../../hooks/useDialogAccessibility';
import { useLanguage } from '../../context/LanguageContext';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl';
  hideCloseButton?: boolean;
  closeOnBackdropClick?: boolean;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  description,
  children,
  maxWidth = 'lg',
  hideCloseButton = false,
  closeOnBackdropClick = true,
}) => {
  const { t } = useLanguage();
  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);

  useDialogAccessibility(isOpen, onClose, panelRef);

  if (!isOpen) return null;

  const maxWidths = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '3xl': 'max-w-3xl',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
      {/* Backdrop */}
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity motion-reduce:transition-none"
        onClick={() => {
          if (closeOnBackdropClick) onClose();
        }}
      />

      {/* Accessible Scroll-Safe Modal Container */}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={clsx(
          'relative w-full max-h-[90vh] flex flex-col bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden z-10 focus:outline-none animate-in fade-in zoom-in-95',
          maxWidths[maxWidth]
        )}
      >
        {/* Header */}
        {(title || description || !hideCloseButton) && (
          <div className="flex items-start justify-between gap-3 p-4 sm:p-6 pb-3.5 sm:pb-4 border-b border-slate-100 shrink-0">
            <div className="min-w-0">
              {title && (
                <h3 id={titleId} className="text-base sm:text-lg font-bold text-slate-900 break-words">
                  {title}
                </h3>
              )}
              {description && (
                <p id={descriptionId} className="text-xs text-slate-500 mt-1 break-words">
                  {description}
                </p>
              )}
            </div>
            {!hideCloseButton && (
              <button
                type="button"
                aria-label={t('ui.closeModalAria', 'Close modal')}
                onClick={onClose}
                className="min-w-[40px] min-h-[40px] p-2 inline-flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition focus:outline-none focus-visible:ring-2 focus-visible:ring-agri-500 shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {/* Scrollable Content */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
};
