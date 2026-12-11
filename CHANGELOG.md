# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

## [1.3.3] - 2026-12-11

### Fixed

- Settings and Body dialogs keep keyboard focus inside, close with Escape, and return focus to the opening control. Body sheet actions stay reachable on small screens.
- Body chart markers remain visible, with distinct weight and body-fat scales and clearer keyboard focus.
- Timer setup has keyboard-operable tabs, larger controls with descriptive labels, and better contrast on the start button.

### Changed

- The app opens directly into the current mode without a blocking splash.
- Timer setup, navigation, Plan, and Settings are easier to scan on phones. Plan starts with Workout collapsed for new users and preserves saved section choices.
- Body shows Add measurement before the chart and skips the empty chart until measurements exist.

## [1.3.2] - 2026-11-28

### Fixed

- Body edits no longer overwrite measurements saved or deleted in another tab.
- Saving or reordering a workout preserves description text that looks like an order field.
- Body CSV exports include older measurements even before the Body screen is opened.
- The interval timer starts and resumes even if audio setup fails.
- The Body chart spaces points by date and selects the nearest point when tap targets overlap.
- The Body clear-data dialog keeps keyboard focus inside and shows errors so users can retry.
- Temporary Google Drive upload failures no longer create duplicate folders.

### Changed

- Settings explains that Drive exports cannot be restored in the app and points to the two restorable local export formats.
- Removed unused backup handlers and UI components.

## [1.3.1] - 2026-11-05

### Fixed

- Imports validate before replacement confirmation; Plan/Timer writes attempt rollback on partial failure.
- HIIT sessions catch up after delayed callbacks, including when paused before the next tick.
- Fresh Body storage starts empty instead of persisting demonstration measurements.
- Body imports validate calendar dates and percentages without depending on row or object-key order.
- Timer settings reject non-finite values and normalize integer settings.
- Body storage failures show retry/error feedback and preserve unsaved drafts.
- Stopwatch sessions hide mode navigation and Settings consistently with HIIT sessions.
- Wake locks handle pending requests and visibility restoration safely.
- Storage access failures no longer prevent startup or automatically overwrite unread saved data.
- Offline builds precache compiled assets and retain unrelated applications' caches.

### Changed

- Split Body chart calculations, rendering, sheet behavior, and styles into focused modules.
- Removed obsolete Plan UI and unused persistence recovery machinery while preserving data migrations.
- Display the application version in Settings and expose all regression tests through `npm test`.

## [1.3.0] - 2026-08-23

### Changed

- Cardio is now a text section.
- Warmup, Cardio, Cooldown, and Notes use plain read mode with explicit edit mode.
- Legacy Cardio lists migrate safely.
- Plan export schema v2 preserves compatibility with v1 imports.
- Improved Plan section hierarchy and mobile readability.

## [1.2.0] - 2026-08-23

### Changed

- Splash animation is now sub-second.
- Redesigned Body around a chart-first mobile hierarchy, including Body Stats with stored height/age and BMI.
- Added Body export/CSV age compatibility.
- Normalized compact, title-only mode headers and aligned HIIT/Stopwatch headers.

## [1.1.0] - 2026-08-23

First tagged release.

### Changed

- Splash animation runs 30% faster.
