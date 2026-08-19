<!-- foundation:identity -->
# Sandclock

An animated hourglass timer with 5, 30, and 60 minute presets sand falls in real time and a browser notification fires when time is up.

- Site: https://sandclock.api.holode.xyz
- Support: support@sandclock.api.holode.xyz
<!-- /foundation:identity -->

## What this is

An animated hourglass timer with 5, 30, and 60 minute presets; sand falls in real time and a browser notification fires when time is up.

## Who it is for

- Visitor (no account needed)
- Signed-in owner (optional, framework-provided)

## Main features

- **Start a timer** — Pick 5, 30, or 60 minutes and start the hourglass; the sand animation runs from full to empty.
- **Watch the hourglass** — Animated sand falls continuously as time elapses; the page reflects remaining time live.
- **Get notified** — When the timer completes, a browser notification fires (user grants permission first); the animation finishes as the last grain falls.
- **Switch duration** — Swap between 5/30/60 minutes, resetting the run.

## Core entities

- TimerSession

## Run locally

```bash
bundle install
bin/rails db:prepare
bin/dev
```

Requires Ruby, PostgreSQL, and the usual Rails toolchain. See `bin/setup` if present.

## Demo

A fresh page with no running timer and the three preset buttons; a short 5-minute demo run demonstrates the animation and completion notification.

## Deploy notes

Production `config.hosts` is derived from `domain` in `config/foundation.yml`. Keep that value aligned with the real host or every request will 403.
