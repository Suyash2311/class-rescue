# ClassRescue

An AI-powered college timetable disruption resolver with a **strict deterministic constraint solver and zero-clash validator**.

## Features

- **Live Timetable Dashboard** with **Before → After** diff highlights (strikethrough old values → bold new values, color-coded status pills).
- **Dynamic Free Resources Pool** showing real-time slot-by-slot availability for every faculty member, classroom, and lab.
- **Natural-Language Disruption Parsing** powered by **Gemini 3.5 Flash-Lite** (`@google/genai`, with a 3.5s timeout and silent fallback to the smart local NLP parser), an optional in-app **Settings / API Key** modal, and `.env` (`VITE_GEMINI_API_KEY`) support. Student notices are generated deterministically so they are instant.
- **Deterministic CSP Solver & Validator** (`src/engine/solver.ts`, `src/engine/validator.ts`):
  - Enforces the **Lab Rule** (`*Lab*` subjects can only use `lab` rooms, never regular classrooms).
  - Runs `validateTimetable(schedule, unavailabilities)` before committing any fix (`0 Clashes Verified` badge).
  - Prevents teacher, class, and room clashes and restricts usage to listed free periods (or freed-up original slots).
  - Supports **multi-disruption state persistence** and detects/auto-repairs invalidated earlier fixes.
  - **Honest no-solution reporting** when constraints cannot be satisfied (never invents resources).
  - **Clarifying questions** when inputs are ambiguous or missing key details.
- **WhatsApp-ready Student Notice** with one-click **Copy Notice**.
- **Undo Last Disruption** & **Reset Timetable** controls.

## Getting Started

```bash
npm install
npm run dev
```

To enable live Gemini 2.5 Flash parsing and notice drafting, copy `.env.example` to `.env` and add your `VITE_GEMINI_API_KEY` — or paste it into the in-app **Settings** modal.

## Verification

```bash
npm run test:engine
npm run build
```

