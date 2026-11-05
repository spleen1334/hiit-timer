import { useEffect, useRef } from 'react';
import type { Messages } from '../../i18n';
import type { PreparedPlanTimerImport } from '../../data/planTimerData';
import type { PreparedBodyCsvImport } from '../../data/bodyCsv';

export type PendingImport =
  | { kind: 'plan'; data: PreparedPlanTimerImport }
  | { kind: 'body'; data: PreparedBodyCsvImport };

export function ImportConfirmDialog({ pending, messages, busy, onCancel, onConfirm }: {
  pending: PendingImport;
  messages: Messages;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => { dialog?.close(); };
  }, []);

  return (
    <dialog ref={dialogRef} className="dialog-card import-confirm-dialog" aria-labelledby="import-confirm-title" aria-describedby="import-confirm-body" onCancel={(event) => { event.preventDefault(); if (!busy) onCancel(); }}>
      <p id="import-confirm-title" className="dialog-title">{messages.importConfirmTitle}</p>
      <p id="import-confirm-body" className="dialog-body">{pending.kind === 'plan' ? messages.importPlanSummary : messages.importBodySummary}</p>
      {pending.kind === 'plan' ? (
        <div className="import-confirm-details">
          <p>{messages.importReplaced} ({pending.data.count}): {pending.data.replacedKeys.map((key) => messages.importKeyLabels[key] ?? key).join(', ') || '—'}</p>
          <p>{messages.importRemoved} ({pending.data.removedKeys.length}): {pending.data.removedKeys.map((key) => messages.importKeyLabels[key] ?? key).join(', ') || '—'}</p>
        </div>
      ) : <p className="import-confirm-details">{messages.bodyMetricsRecentLabel}: {pending.data.count}</p>}
      <div className="dialog-actions import-confirm-actions">
        <button type="button" className="dialog-button dialog-button-secondary" onClick={onCancel} disabled={busy} autoFocus>{messages.cancelLabel}</button>
        <button type="button" className="dialog-button dialog-button-danger" onClick={onConfirm} disabled={busy}>{messages.importConfirmAction}</button>
      </div>
    </dialog>
  );
}
