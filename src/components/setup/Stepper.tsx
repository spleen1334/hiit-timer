import { clamp } from '../../timer/math';
import type { Messages } from '../../i18n';

type StepperProps = {
  messages: Pick<Messages, 'decreaseSetting' | 'increaseSetting'>;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  tint: string;
  unit?: string;
  onChange: (next: number) => void;
};

export function Stepper({ messages, label, value, min, max, step = 1, tint, unit, onChange }: StepperProps) {
  return (
    <div className={`stepper-card stepper-${tint}`}>
      <div className="stepper-meta">
        <p className="stepper-label">{label}</p>
        <div className="stepper-value">{value}{unit ? <span className="stepper-unit"> {unit}</span> : null}</div>
      </div>

      <div className="stepper-controls">
        <button type="button" aria-label={messages.decreaseSetting(label)} onClick={() => onChange(clamp(value - step, min, max))}>
          −
        </button>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
          aria-label={label}
          aria-valuetext={unit ? `${value} ${unit}` : undefined}
        />
        <button type="button" aria-label={messages.increaseSetting(label)} onClick={() => onChange(clamp(value + step, min, max))}>
          +
        </button>
      </div>
    </div>
  );
}
