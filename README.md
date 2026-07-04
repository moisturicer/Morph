# Morph

Morph is a self-improvement web app built around the idea of "locking in" and becoming a better version of yourself. Most habit trackers are built around streaks and checkboxes, which turns missing a day into a failure. Morph is built around the opposite idea: progress is continuous, setbacks are recoverable, and the goal is becoming, not performing.
  
The core metaphor is metamorphosis. As you complete daily tasks and work toward long-term goals, you advance through growth stages, from egg to caterpillar to chrysalis to butterfly. The stages are not a gimmick. They are a reframing of what progress looks like: gradual, biological, and inevitable if you keep showing up.

Morph is account-based and runs entirely in the browser. Sign in from any device and your data follows you. No installation required. It works on any phone, tablet, or desktop through a standard web browser, including Safari on iPhone, with no App Store involved.

Most self-improvement apps fail in one of two ways. The first is complexity: too many features, too much friction before you can log anything. The second is guilt: a broken streak that makes starting over feel pointless. Morph is designed to avoid both. The personal layer is simple by intention. The streak has grace days built in. Pausing a task preserves its history. Finished goals stay visible as wins rather than disappearing.

The social layer is built around accountability and friendly competition rather than performance. Profiles are public so anyone on Morph can find and follow you. Your streak, stage, and completion rate are visible to everyone. Your specific goals stay private unless you choose to share them. Interactive features like nudges, reactions, and challenges are only available between mutual follows, meaning people who follow each other, so strangers cannot send you anything unsolicited.

---

## Features

### Personal

- Create tasks with three schedule types: every day, specific days of the week, or a target number of times per week
- Per-task reminder labels shown in-app at the time you set
- Four categories to organize tasks: mind, body, skill, and rest
- Long-term goals with three progress types: milestone-based, count to a target, or build a habit over time
- Link a task to a goal so daily effort feeds into long-term progress
- Streak tracking with built-in grace days so one missed day does not break your momentum
- Pause a task without deleting it; history is preserved and it stops counting against you while paused
- A metamorphosis growth system where completing tasks advances you through stages
- Light and dark mode
- Account-based sign-in so your data is accessible from any device or browser

### Social

- Public profile showing your username, current stage, streak, completion rate, and follower and following counts
- Search any user by username and follow them without requiring their approval
- Opt-in goal sharing: choose per goal whether it appears on your public profile
- Nudges: a single tap that sends a notification to a mutual follow to get moving
- Reactions: send an emoji response to a mutual follow's completion or milestone
- Challenges: two or more mutual follows commit to a shared goal tracked together
- Head-to-head streaks between two mutual follows on the same task category or challenge
- Mutual-follow leaderboard ranked by streak, completion rate, or challenge progress

---

## Tech stack

### Language and framework

- TypeScript across the entire codebase
- React 19 for the UI
- Vite for bundling and the development server

### UI

- Tailwind CSS for styling
- lucide-react for icons
- Recharts for the heatmap calendar and trend charts
- Plain React SVG components for the growth ring and milestone track

### Client state and data

- TanStack Query for data fetching, caching, and optimistic updates
- Zustand for lightweight UI state such as open modals and selected tabs
- Supabase Realtime for live delivery of nudges and reactions via WebSocket
- Luxon for date arithmetic and correct handling of time zones and daylight saving time
- crypto.randomUUID() built into all modern browsers for generating UUID primary keys

### Backend

- Supabase Auth for magic link sign-in and session management
- Supabase Postgres as the primary database
- Row Level Security on every table to enforce access control at the database level
- A public_profiles view that exposes only safe public columns
- A Postgres trigger function that recomputes and caches each user's streak on every completion write
- Supabase Realtime for pushing nudge and reaction events to connected clients
- Supabase Storage for progress photos
- supabase-js as the client SDK

There is no custom backend server and no backend framework. Supabase replaces the server entirely. Optimistic updates via TanStack Query make interactions feel instant regardless of connection speed.

---

## License

Copyright (c) 2026. All rights reserved.

This software and its source code are proprietary. No part of this codebase may be used, copied, modified, merged, published, distributed, sublicensed, or sold without explicit written permission from the author.