import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { LogOut, X, AlertTriangle } from 'lucide-react';

interface ExitEditorConfirmModalProps {
  hasUnsavedChanges?: boolean;
  onSaveAndExit?: () => void;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ExitEditorConfirmModal: React.FC<ExitEditorConfirmModalProps> = ({
  hasUnsavedChanges = false,
  onSaveAndExit,
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  return createPortal(
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 999999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(15, 23, 42, 0.55)',
      }}
      onClick={onCancel}
    >
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          padding: '24px',
          width: '420px',
          maxWidth: '92vw',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          border: '1px solid #e2e8f0',
        }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="exit-editor-title"
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                background: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)',
                border: '1px solid #bfdbfe',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#2563eb',
                flexShrink: 0,
              }}
            >
              <LogOut size={18} style={{ transform: 'rotate(180deg)' }} />
            </div>
            <div>
              <h3
                id="exit-editor-title"
                style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#0f172a' }}
              >
                Exit Editor?
              </h3>
              <span style={{ fontSize: '12px', color: '#64748b' }}>
                Return to your store dashboard
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            style={{
              background: 'none',
              border: 'none',
              color: '#94a3b8',
              cursor: 'pointer',
              padding: '4px',
              borderRadius: '6px',
              display: 'flex',
              alignItems: 'center',
            }}
            title="Close dialog"
            aria-label="Close dialog"
          >
            <X size={16} />
          </button>
        </div>

        <p style={{ margin: hasUnsavedChanges ? '0 0 14px' : '0 0 20px', fontSize: '13.5px', color: '#475569', lineHeight: 1.55 }}>
          Are you sure you want to exit the editor? You can come back anytime to keep customizing your storefront.
        </p>

        {hasUnsavedChanges && (
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px',
              padding: '10px 12px',
              borderRadius: '8px',
              backgroundColor: '#fffbeb',
              border: '1px solid #fde68a',
              marginBottom: '20px',
              fontSize: '12.5px',
              color: '#92400e',
              lineHeight: 1.45,
            }}
          >
            <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: '1px', color: '#d97706' }} />
            <span>You have unsaved draft changes. Save before exiting to make sure nothing is lost.</span>
          </div>
        )}

        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={onCancel}
            style={{
              padding: '9px 15px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#475569',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: '13px',
            }}
          >
            Stay
          </button>
          {hasUnsavedChanges && onSaveAndExit ? (
            <>
              <button
                type="button"
                onClick={onConfirm}
                style={{
                  padding: '9px 15px',
                  borderRadius: '8px',
                  border: '1px solid #fecaca',
                  background: '#fef2f2',
                  color: '#dc2626',
                  cursor: 'pointer',
                  fontWeight: 600,
                  fontSize: '13px',
                }}
              >
                Exit Anyway
              </button>
              <button
                type="button"
                onClick={onSaveAndExit}
                style={{
                  padding: '9px 17px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#2563eb',
                  color: '#ffffff',
                  cursor: 'pointer',
                  fontWeight: 600,
                  fontSize: '13px',
                  boxShadow: '0 4px 12px rgba(37, 99, 235, 0.25)',
                }}
              >
                Save &amp; Exit
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onConfirm}
              style={{
                padding: '9px 18px',
                borderRadius: '8px',
                border: 'none',
                background: '#2563eb',
                color: '#ffffff',
                cursor: 'pointer',
                fontWeight: 600,
                fontSize: '13px',
                boxShadow: '0 4px 12px rgba(37, 99, 235, 0.25)',
              }}
            >
              Exit Editor
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
