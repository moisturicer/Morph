# Morph

A personal "locking in" app for becoming a better version of yourself — daily tasks, long-term goals, and a streak that grows you through stages rather than punishing you for slipping.

---

## Overview

Morph is a small, offline-friendly mobile app for one person (built to comfortably support a handful of accounts). You create tasks with flexible schedules, track progress toward long-term goals, and watch a metamorphosis "growth ring" advance as you complete what you set out to do each day.

The guiding principle is encouragement over guilt. Streaks can be protected, tasks can be paused without losing history, and progress is framed as becoming, not as a tally of failures.

---

## Features

- Create tasks with three schedule types: every day, specific days of the week, or a number of times per week
- Per-task reminder times delivered as on-device notifications that work offline
- Categories (mind, body, skill, rest) to organize and balance your tasks
- Long-term goals with three progress types: milestone, count-to-a-target, and build-a-habit
- Link a task to a goal so daily effort feeds long-term progress
- A streak with built-in forgiveness (grace days) so one missed day does not erase your momentum
- Pause a task instead of deleting it — history is kept, and it stops counting against you while paused
- A metamorphosis growth system: completing tasks advances you through stages
- Light and dark mode
- Account-based sign-in so your data follows you across devices
- Works offline; syncs when a connection returns

---

## Tech Stack

### Language and app framework
- TypeScript
- React Native via Expo (with dev builds)
- Expo Router for file-based navigation

### UI
- NativeWind for styling (StyleSheet plus design tokens is the zero-dependency fallback)
- lucide-react-native for icons
- react-native-svg for the growth ring and milestone track
- react-native-gifted-charts for the calendar heatmap and trends
- expo-image and expo-image-picker for progress photos

### Client data and state
- expo-sqlite as the local database and source of truth for the UI
- TanStack Query (with persistence) for async state and caching
- Zustand for light app-level UI state
- Luxon for date math and time-zone and daylight-saving handling
- expo-crypto for UUID generation

### Device capabilities
- expo-notifications for local scheduled reminders
- async-storage to persist the auth session
- react-native-url-polyfill for the Supabase client

### Backend (Backend-as-a-Service)
- Supabase Auth (magic link)
- Supabase Postgres (the database)
- Row Level Security (owner-only access on every table)
- Supabase Storage (progress photo files)
- supabase-js as the client SDK

### Sync
- A small custom bridge: an outbox table plus pull and push routines, with last-write-wins reconciliation keyed on each row's updated timestamp

### Build and ship
- EAS Build for cloud iOS and Android builds
- EAS Update for optional over-the-air JavaScript updates
- TestFlight for iOS distribution; Play Console internal testing or a direct APK for Android
- Jest and React Native Testing Library for tests (especially the pure logic)

There is intentionally no backend framework, no realtime layer, and no edge functions. Supabase replaces the server entirely, and the features that would require them (social, large scale) are out of scope.

---

## Architecture

Two pieces talk directly to each other: the Expo app on the device, and Supabase in the cloud.

On the device, SQLite is the source of truth the screens read from and write to first, so the app is instant and works without a connection. A thin sync layer is the only place the local database and Supabase ever meet. Reads come straight from SQLite; writes are applied locally and queued in an outbox, then flushed to Supabase when online. On open or pull-to-refresh, remote changes are pulled down and upserted into SQLite. Because every row carries an updated timestamp, reconciliation is simply last-write-wins.

Streaks are never stored as a counter. They are derived from the completions table by a pure function, so they are always correct by construction.

Three schema habits are followed everywhere to keep multi-device sync painless: UUID primary keys, an updated timestamp on every row, and soft deletes via a deleted flag instead of removing rows.

---

## Project Structure

```
habit-app/
  app/                     Expo Router screens (kept thin)
    _layout.tsx            root: providers and auth gate
    index.tsx              redirect to today or sign-in
    (auth)/
      sign-in.tsx          magic-link entry
    (app)/
      _layout.tsx          bottom tabs: today, tasks, add, goals, you
      today.tsx            home: growth ring and today's tasks
      profile.tsx          you: streaks, stages, settings, export
      tasks/
        index.tsx          all-tasks management
        new.tsx            add task
        [id].tsx           edit task
      goals/
        index.tsx          all goals and progress
        new.tsx            create goal
        [id].tsx           goal detail and milestones

  src/
    lib/
      supabase.ts          Supabase client
      notifications.ts     schedule and cancel local reminders
    db/                    local SQLite mirror
      client.ts            open database, singleton
      schema.sql           table definitions, mirrors Supabase plus outbox
      migrations.ts        versioned, runs on app start
      queries/             typed SQL helpers (no UI, no network)
    sync/                  the only bridge between SQLite and Supabase
      pull.ts
      push.ts
      outbox.ts
    features/              domain logic the screens call
      tasks/
      schedules/           daily, days, times-per-week rules
      completions/         optimistic check-off and outbox writes
      streaks/             pure streak computation with grace
      goals/               milestone, count, habit progress
      stages/              progress to metamorphosis stage
    components/            GrowthRing, TaskRow, ScheduleField, WeekdayPicker,
                           GoalCard, MilestoneTrack, and a ui/ folder
    providers/             AuthProvider, ThemeProvider
    constants/             categories, stages
    theme/                 colors and tokens
    utils/                 dates (local-day boundary) and ids

  assets/
  .env                     Supabase URL and anon key
  app.json
  tsconfig.json
  package.json
```

