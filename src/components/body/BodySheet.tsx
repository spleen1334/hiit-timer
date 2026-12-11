import { useEffect, useRef, type ReactNode } from 'react';

export function BodySheet({ labelledBy, trigger, onDismiss, children }: {
  labelledBy: string;
  trigger: HTMLButtonElement | null;
  onDismiss: () => void;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (trigger?.isConnected) trigger.focus();
    };
  }, [trigger]);

  return (
    <dialog
      ref={dialogRef}
      className="body-metrics-sheet"
      aria-labelledby={labelledBy}
      onCancel={(event) => { event.preventDefault(); onDismiss(); }}
    >
      <div className="body-metrics-sheet-handle" aria-hidden="true" />
      {children}
    </dialog>
  );
}
