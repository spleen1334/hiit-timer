import { forwardRef, useEffect, type ReactNode, type RefObject } from 'react';

type BodySheetProps = {
  labelledBy: string;
  profile?: boolean;
  children: ReactNode;
};

export const BodySheet = forwardRef<HTMLElement, BodySheetProps>(function BodySheet({ labelledBy, profile, children }, ref) {
  return (
    <div className="body-metrics-sheet-overlay" role="presentation">
      <section
        className={`body-metrics-sheet${profile ? ' body-metrics-profile-sheet' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        ref={ref}
        tabIndex={-1}
      >
        <div className="body-metrics-sheet-handle" aria-hidden="true" />
        {children}
      </section>
    </div>
  );
});

export function useBodySheetFocus(
  isAnySheetOpen: boolean,
  measurementSheetRef: RefObject<HTMLElement | null>,
  measurementTriggerRef: RefObject<HTMLButtonElement | null>,
  dismissMeasurementSheet: () => void,
  dismissProfileSheet: () => void,
) {
  useEffect(() => {
    if (isAnySheetOpen) {
      window.requestAnimationFrame(() => {
        const firstControl = measurementSheetRef.current?.querySelector<HTMLElement>(
          'input:not([disabled]), button:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        (firstControl ?? measurementSheetRef.current)?.focus();
      });
      return;
    }

    if (measurementTriggerRef.current?.isConnected) {
      measurementTriggerRef.current.focus();
    }
  }, [isAnySheetOpen]);

  useEffect(() => {
    if (!isAnySheetOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        dismissMeasurementSheet();
        dismissProfileSheet();
        return;
      }

      if (event.key !== 'Tab' || !measurementSheetRef.current) {
        return;
      }

      const focusable = Array.from(
        measurementSheetRef.current.querySelectorAll<HTMLElement>(
          'input:not([disabled]), button:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );

      if (focusable.length === 0) {
        event.preventDefault();
        measurementSheetRef.current.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    const handleFocusIn = (event: FocusEvent) => {
      if (measurementSheetRef.current?.contains(event.target as Node)) {
        return;
      }

      const firstControl = measurementSheetRef.current?.querySelector<HTMLElement>(
        'input:not([disabled]), button:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      (firstControl ?? measurementSheetRef.current)?.focus();
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('focusin', handleFocusIn);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('focusin', handleFocusIn);
    };
  }, [isAnySheetOpen]);

}
