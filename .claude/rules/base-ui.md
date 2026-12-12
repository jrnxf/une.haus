---
paths:
  - "src/components/**/*.tsx"
---

## Base UI Components

Never use `ring` for container outlines on Base UI popup/dropdown components (select, dropdown menu, popover, etc.). Use `border` instead. `ring` renders via `box-shadow` which behaves differently across browsers and doesn't match the rest of the design system's use of real borders.
