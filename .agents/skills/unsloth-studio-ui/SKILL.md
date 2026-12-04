---
name: unsloth-studio-ui
description: Apply Unsloth Studio's precision developer UI design system (crisp porcelain #fefefd light and obsidian #181818 dark surfaces, signature #17b88b emerald primary accent, subtle 1px borders, tabular numerals, and touch-safe hover states) when building or redesigning web applications.
---

# Unsloth Studio UI Craft

Derived from `unslothai/unsloth` (`studio/frontend/src/index.css` & `package.json`).

## Palette & Surface Tokens
- **Light Surface**: `--background: #fefefd`, sidebar `#ffffff`, subtle border `#f2f2f2`, accent wash `#ececec` / `#262626`.
- **Dark Studio Surface**: `--background: #181818`, elevated card `#1f2023`, subtle 1px border `rgba(255,255,255,0.09)`.
- **Signature Primary Accent**: `#17b88b` (`--primary: #17b88b`, crisp emerald) paired with pure white foreground (`oklch(1 0 0)`).

## Typography & Layout Discipline
- **Font pairing**: `Inter` + `Space Grotesk` / `Plus Jakarta Sans` + `JetBrains Mono` with `font-variant-numeric: tabular-nums` on all numeric metrics.
- **Tailwind v4 Dark & Hover**:
  - `@custom-variant dark (&:is(.dark *));` so theme switching works cleanly via `.dark` class.
  - `@custom-variant hover { @media (hover: hover) { &:hover:where(:not(:disabled)) { @slot; } } }` so mobile touch devices never show sticky hover states.
- **UI Discipline**: Hairline 1px borders, clean pill segmented controls (`btn-fill`), scroll-faded sidebars, high-contrast status pills, and zero unnecessary decorative clutter.
