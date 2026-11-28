import { useEffect, useRef, useState } from 'react';
import { LOCALE_OPTIONS, type Locale } from '../../i18n';

export function ConfirmDialog({
  title,
  body,
  cancelLabel,
  confirmLabel,
  onCancel,
  onConfirm,
}: {
  title: string;
  body: string;
  cancelLabel: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="dialog-overlay" role="dialog" aria-modal="true" aria-labelledby="confirm-dialog-title">
      <div className="dialog-card">
        <p id="confirm-dialog-title" className="dialog-title">
          {title}
        </p>
        <p className="dialog-body">{body}</p>
        <div className="dialog-actions">
          <button type="button" className="dialog-button dialog-button-secondary" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="button" className="dialog-button dialog-button-danger" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function TypedConfirmDialog({
  title,
  body,
  instruction,
  cancelLabel,
  confirmLabel,
  errorLabel,
  onCancel,
  onConfirm,
}: {
  title: string;
  body: string;
  instruction: string;
  cancelLabel: string;
  confirmLabel: string;
  errorLabel: string;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const [confirmation, setConfirmation] = useState('');
  const [status, setStatus] = useState<'idle' | 'busy' | 'error'>('idle');
  const busy = status === 'busy';
  const canConfirm = confirmation === 'YES' && !busy;

  useEffect(() => {
    const dialog = dialogRef.current;
    const trigger = document.activeElement;
    dialog?.showModal();
    cancelRef.current?.focus();
    return () => {
      dialog?.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);

  const confirm = async () => {
    if (!canConfirm) return;
    setStatus('busy');
    try {
      await onConfirm();
    } catch {
      setStatus('error');
    }
  };

  return (
    <dialog ref={dialogRef} className="dialog-card" aria-labelledby="typed-confirm-dialog-title" aria-describedby="typed-confirm-dialog-body"
      onCancel={(event) => { event.preventDefault(); if (!busy) onCancel(); }}>
      <p id="typed-confirm-dialog-title" className="dialog-title">
        {title}
      </p>
      <p id="typed-confirm-dialog-body" className="dialog-body">{body}</p>
      <label className="dialog-confirm-field">
        <span>{instruction}</span>
        <input value={confirmation} disabled={busy} onChange={(event) => setConfirmation(event.target.value)} autoCapitalize="characters" />
      </label>
      {status === 'error' ? <p className="settings-error" role="alert">{errorLabel}</p> : null}
      <div className="dialog-actions">
        <button ref={cancelRef} type="button" className="dialog-button dialog-button-secondary" onClick={onCancel} disabled={busy}>
          {cancelLabel}
        </button>
        <button type="button" className="dialog-button dialog-button-danger" onClick={() => void confirm()} disabled={!canConfirm}>
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}

export function LocaleDialog({
  title,
  cancelLabel,
  selectedLocale,
  onClose,
  onSelect,
}: {
  title: string;
  cancelLabel: string;
  selectedLocale: Locale;
  onClose: () => void;
  onSelect: (nextLocale: Locale) => void;
}) {
  return (
    <div className="dialog-overlay" role="dialog" aria-modal="true" aria-labelledby="locale-dialog-title">
      <div className="dialog-card locale-dialog-card">
        <p id="locale-dialog-title" className="dialog-title">
          {title}
        </p>
        <div className="locale-dialog-options" role="listbox" aria-label={title}>
          {LOCALE_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              className={`locale-dialog-option ${selectedLocale === option.id ? 'is-selected' : ''}`}
              onClick={() => onSelect(option.id)}
              role="option"
              aria-selected={selectedLocale === option.id}
            >
              <span>{option.label}</span>
              <span className="locale-option-mark" aria-hidden="true">
                {selectedLocale === option.id ? '●' : ''}
              </span>
            </button>
          ))}
        </div>
        <div className="dialog-actions">
          <button type="button" className="dialog-button dialog-button-secondary" onClick={onClose}>
            {cancelLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function InfoDialog({
  title,
  body,
  closeLabel,
  onClose,
}: {
  title: string;
  body: string;
  closeLabel: string;
  onClose: () => void;
}) {
  return (
    <div className="dialog-overlay" role="dialog" aria-modal="true" aria-labelledby="info-dialog-title">
      <div className="dialog-card">
        <p id="info-dialog-title" className="dialog-title">
          {title}
        </p>
        <p className="dialog-body">{body}</p>
        <div className="dialog-actions">
          <button type="button" className="dialog-button dialog-button-secondary" onClick={onClose}>
            {closeLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
