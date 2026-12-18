# PulsePlan

Burnout-aware student study planner for **Ryze Hacks 2026** (Student Wellbeing & Productivity track).

- **Live Demo:** https://priyams1608-rgb.github.io/PulsePlan/
- **Repository:** https://github.com/priyams1608-rgb/PulsePlan

## What It Does
- **Energy-Scaled Safe Cap:** Calculates a realistic daily study cap from your mental energy slider.
- **Load & Mismatch Checks:** Weighs active tasks by duration, cognitive load, and priority, and flags mismatches against your planned study hours.
- **One-Click Auto-Balance:** Defers low/medium-priority tasks first and brings planned hours back toward your safe cap.
- **Focus & Recovery:** Includes a 25m/5m Pomodoro timer, a guided 60-second breathing reset, and a 7-day energy vs. load Canvas chart.
- **Demo & Dark Mode:** `Load Demo` populates an exam-overload scenario for quick testing; theme and tasks persist in `localStorage`.

## How It Works
`getSafeHoursCap()` scales a baseline study ceiling with current energy, while `getLoadScore()` blends weighted active task effort, the planned-hours-to-cap ratio, and any task-vs-planned-hours overrun.

## Stack
- Vanilla HTML, CSS, and JavaScript (`index.html`, `style.css`, `app.js`)
- `localStorage` (no backend or external API keys)

## Run Locally
```bash
git clone [https://github.com/priyams1608-rgb/PulsePlan.git](https://github.com/priyams1608-rgb/PulsePlan.git)
cd PulsePlan
# Open index.html in your browser
