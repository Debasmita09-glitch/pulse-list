# PulseList — Neon To-Do

PulseList is a sleek, zero-dependency to-do list web app built with HTML, CSS, and vanilla JavaScript. Wrapped in a dark glassmorphic interface with glowing **neon purple**, **blue**, and **orange** accents, it runs entirely in the browser with automatic `localStorage` persistence.

## Features

- **Live Progress Dashboard**: Animated SVG completion ring paired with real-time counters for **Total**, **Active**, **High Priority**, and **Completed** tasks.
- **Rich Task Creation**: Add tasks quickly with `Enter`, or expand **Details** to set a category (`Personal`, `Work`, `Urgent`, `Ideas`), priority (`Low`, `Medium`, `High`), due date, and notes.
- **Filtering, Search & Sorting**: Filter by status (**All**, **Active**, **Today**, **Done**) or category tag, search across titles/notes/tags, and sort by **Manual Order**, **Priority**, **Due Date**, or **Newest**.
- **Drag-and-Drop Reordering**: Reorder tasks directly via the drag handle when viewing **All**, **All Tags**, and **Manual Order** with an empty search bar.
- **Inline Modal Editing**: Double-click any task or click its edit button to update its title, category, priority, due date, or notes.
- **Undo Toast & Clear Completed**: Safely delete individual tasks or clear all completed items with a quick **Undo** action.
- **Data Utilities**: Export your tasks as a JSON file (`Export JSON`) or restore the starter tasks (`Reset Sample`).
- **Customizable Glow & Effects**: Toggle between **Vibrant** and **Subtle** glow modes, with neon particle completion bursts that respect `prefers-reduced-motion`.
- **Keyboard Shortcuts**:
  - `/` or `N` — Focus the new task input
  - `Enter` — Add the task
  - `Esc` — Close the edit modal

## Color Palette

| Role | Color | Hex |
| --- | --- | --- |
| Primary Neon | Purple | `#a855f7` |
| Secondary Neon | Blue | `#00d4ff` |
| Accent / High Priority | Orange | `#ff6b2b` |
| Deep Background | Midnight Indigo | `#060611` |

## Project Structure

```text
neon-todo/
├── index.html   # App layout, progress ring, controls, and edit modal
├── styles.css   # Neon glassmorphic theme, animations, and responsive rules
├── app.js       # Task state, localStorage sync, drag-and-drop, and particle FX
└── README.md    # Project documentation
```

## Getting Started

No build step or package installation is required.

### Option 1: Open directly
Open `index.html` in any modern web browser.

### Option 2: Run with a local server (recommended)
```bash
python -m http.server 4173 --bind 127.0.0.1
```
Then visit `http://127.0.0.1:4173`.

## Data Storage

- Tasks are saved locally in your browser under `localStorage` key `pulselist_tasks_v1`.
- Glow mode preference is saved under `pulselist_glow_mode_v1`.
- Clearing browser site data will reset saved tasks; use **Export JSON** to back them up anytime.

## Browser Support

Works in modern evergreen browsers (Chrome, Edge, Firefox, Safari). Fonts (`Space Grotesk` and `Inter`) load from Google Fonts with clean system font fallbacks for offline use.
