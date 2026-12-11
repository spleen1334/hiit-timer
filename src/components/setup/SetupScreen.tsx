import type { Messages } from '../../i18n';
import { formatStopwatchTime } from '../../timer/math';
import type { SessionMode, SessionTotals, TimerSettings, TimerToolMode } from '../../timer/types';
import { RunControls } from '../run/RunControls';
import { TimerCard } from '../run/TimerCard';
import { PlayIcon, RestartIcon, StopwatchIcon, TimerStackIcon } from '../shared/icons';
import { StatsPanel } from './StatsPanel';
import { Stepper } from './Stepper';

type SetupScreenProps = {
  messages: Messages;
  timerTool: TimerToolMode;
  settings: TimerSettings;
  statsOpen: boolean;
  sessionTotals: SessionTotals;
  stopwatchMode: SessionMode;
  stopwatchElapsedMs: number;
  onSettingChange: <K extends keyof TimerSettings>(key: K, next: TimerSettings[K]) => void;
  onToggleStats: () => void;
  onToolChange: (next: TimerToolMode) => void;
  onStart: () => void;
  onStopwatchPause: () => void;
  onStopwatchResume: () => void;
  onStopwatchReset: () => void;
};

export function SetupScreen({
  messages,
  timerTool,
  settings,
  statsOpen,
  sessionTotals,
  stopwatchMode,
  stopwatchElapsedMs,
  onSettingChange,
  onToggleStats,
  onToolChange,
  onStart,
  onStopwatchPause,
  onStopwatchResume,
  onStopwatchReset,
}: SetupScreenProps) {
  const isHiitMode = timerTool === 'hiit';
  const isStopwatchActive = stopwatchMode !== 'setup';
  const stopwatchTime = formatStopwatchTime(stopwatchElapsedMs);

  return (
    <section className={`panel setup-panel ${isHiitMode ? '' : `setup-panel-stopwatch ${isStopwatchActive ? 'setup-panel-stopwatch-active' : ''}`}`}>
      <h1 className="setup-title">{isHiitMode ? messages.timerHeaderTitle : messages.stopwatchHeaderTitle}</h1>
      {!isStopwatchActive ? (
          <div
            className="timer-tool-switch"
            role="tablist"
            aria-label={messages.timerTabLabel}
            onKeyDown={(event) => {
              const next = event.key === 'Home' ? 'hiit' : event.key === 'End' ? 'stopwatch'
                : event.key === 'ArrowLeft' || event.key === 'ArrowRight' ? (isHiitMode ? 'stopwatch' : 'hiit')
                : null;
              if (!next) return;
              event.preventDefault();
              event.currentTarget.querySelector<HTMLButtonElement>(`#timer-tab-${next}`)?.focus();
              onToolChange(next);
            }}
          >
            <button
              id="timer-tab-hiit"
              type="button"
              className={`timer-tool-tab ${isHiitMode ? 'is-active' : ''}`}
              aria-selected={isHiitMode}
              tabIndex={isHiitMode ? 0 : -1}
              role="tab"
              onClick={() => onToolChange('hiit')}
            >
              <TimerStackIcon />
              <span>{messages.hiitTimerLabel}</span>
            </button>
            <button
              id="timer-tab-stopwatch"
              type="button"
              className={`timer-tool-tab ${!isHiitMode ? 'is-active' : ''}`}
              aria-selected={!isHiitMode}
              tabIndex={!isHiitMode ? 0 : -1}
              role="tab"
              onClick={() => onToolChange('stopwatch')}
            >
              <StopwatchIcon />
              <span>{messages.stopwatchLabel}</span>
            </button>
          </div>
      ) : null}

      {isHiitMode ? (
        <div className="timer-tool-panel" role="tabpanel" aria-labelledby="timer-tab-hiit">
          <div className="stepper-grid">
            <Stepper
              messages={messages}
              label={messages.activeLabel}
              value={settings.activeSeconds}
              min={1}
              max={120}
              tint="red"
              unit={messages.secondsUnit}
              onChange={(next) => onSettingChange('activeSeconds', next)}
            />
            <Stepper
              messages={messages}
              label={messages.restLabel}
              value={settings.restSeconds}
              min={1}
              max={120}
              tint="green"
              unit={messages.secondsUnit}
              onChange={(next) => onSettingChange('restSeconds', next)}
            />
            <Stepper
              messages={messages}
              label={messages.roundsLabel}
              value={settings.rounds}
              min={1}
              max={20}
              tint="gold"
              onChange={(next) => onSettingChange('rounds', next)}
            />
            <Stepper
              messages={messages}
              label={messages.delayLabel}
              value={settings.initialDelay}
              min={0}
              max={60}
              tint="blue"
              unit={messages.secondsUnit}
              onChange={(next) => onSettingChange('initialDelay', next)}
            />
          </div>

          <button type="button" className="primary-button" onClick={onStart}>
            {messages.startTimer}
          </button>

          <div className="panel-toggle-row">
            <StatsPanel
              messages={messages}
              isOpen={statsOpen}
              sessionTotals={sessionTotals}
              onToggleOpen={onToggleStats}
            />
          </div>
        </div>
      ) : (
        <div className="timer-tool-panel" role={isStopwatchActive ? undefined : 'tabpanel'} aria-labelledby={isStopwatchActive ? undefined : 'timer-tab-stopwatch'}>
          <TimerCard
            timerTool="stopwatch"
            elapsedTime={stopwatchTime}
            elapsedMs={stopwatchElapsedMs}
            stopwatchState={stopwatchMode}
          />

          {stopwatchMode === 'setup' ? (
            <div className="run-controls stopwatch-inline-controls">
              <button type="button" className="primary-button action-button" onClick={onStart}>
                <PlayIcon />
                {messages.startStopwatch}
              </button>
              <button
                type="button"
                className="ghost-button action-button action-button-danger action-button-icon-only"
                onClick={onStopwatchReset}
                aria-label={messages.resetLabel}
                title={messages.resetLabel}
                disabled
              >
                <RestartIcon />
              </button>
            </div>
          ) : (
            <RunControls
              messages={messages}
              timerTool="stopwatch"
              mode={stopwatchMode}
              onPause={onStopwatchPause}
              onResume={onStopwatchResume}
              onRestart={onStopwatchReset}
              onReset={onStopwatchReset}
              onStop={onStopwatchReset}
            />
          )}
        </div>
      )}
    </section>
  );
}
