---
name: frontend-design-qa
description: >-
  Enforces the project's DESIGN.md design system (Microsoft Fluent 2 + IBM Carbon
  with unified Design Tokens) before and during any frontend UI work, and runs a
  mandatory post-implementation visual verification workflow (live render, multi-viewport
  screenshots, layout/alignment/whitespace/mobile audit, and self-fix loop).
  Use this skill whenever creating, modifying, or reviewing any frontend page,
  layout, component, or stylesheet in this repository.
---

# Frontend Design & Visual QA Workflow

This skill ensures every frontend change in this repository strictly adheres to
the project's unified design system and passes real-browser visual inspection.

## Phase 1: Pre-Implementation Design Alignment (Mandatory)

Before writing or editing any UI component, page, or stylesheet:

1. **Read `DESIGN.md`** at the repository root (`DESIGN.md`).
2. **Check Design Tokens first**:
   - Use only CSS custom properties defined in `DESIGN.md` / `src/styles/tokens.css` for colors, spacing, typography, radii, shadows, and z-index.
   - Never introduce raw hex colors or off-grid spacing (e.g., `5px`, `13px`, `18px`) unless explicitly defined in the spacing ramp (`2px`, `4px`, `6px`, `8px`, `12px`, `16px`, `20px`, `24px`, `32px`, `48px`).
   - Do not mix conflicting visual patterns from excluded systems (no Material heavy elevation/ripples, no oversized pill radii, no Ant Design heavy form chrome).
3. **Verify Layout & Component Geometry**:
   - Tool workbench pages must fit `100dvh` with no outer page scrollbar.
   - Header = `52px`, Category Bar = `40px`, Pane Toolbar = `40px`, Toolbar icon buttons = `28px × 28px`, Icons = `16px` (`strokeWidth={1.75}`).
   - All interactive icon-only buttons must have `aria-label`, Tooltip, and unified `focus-visible` ring.
   - Support both Light and Dark (`[data-theme="dark"]`) themes from the start.

## Phase 2: Post-Implementation Visual Verification (Mandatory)

After implementing or modifying any frontend UI, **do not consider the task done until you visually inspect the rendered app**:

1. **Start the local dev server** (e.g., `npm run dev`) if not already running.
2. **Render and capture screenshots** using the browser subagent across required states and viewports:
   - **Desktop (`1440×900`) — Light mode**: Default state + populated realistic data state + error/edge state.
   - **Desktop (`1440×900`) — Dark mode**: Toggle theme and verify contrast and syntax colors.
   - **Narrow Desktop / Tablet (`1024×768`)**: Verify toolbar does not wrap awkwardly and SplitPane stays usable.
   - **Mobile (`390×844`)**: Verify responsive layout switch (tabbed pane or stacked layout), zero horizontal overflow, and touch targets >= `36px`.
3. **Audit against the 6-Point Checklist**:
   - **Layout**: No double scrollbars, no clipped/overlapping elements, SplitPane resizes cleanly.
   - **Alignment**: Header, sub-nav, and pane toolbars share clean vertical center alignment and consistent horizontal padding.
   - **Whitespace & Density**: Balanced breathing room; no cramped controls or awkward empty gaps.
   - **Visual Hierarchy**: Data content is primary; toolbar controls are secondary; brand green (`#00b96b`) is reserved for primary actions and active states.
   - **Edge Cases**: Long unbroken strings, deep nesting, empty state, and syntax error banner do not break layout.
   - **Mobile Ergonomics**: No horizontal page overflow; navigation and toolbar remain accessible.
4. **Fix & Re-Verify Loop**:
   - If any visual defect is spotted in screenshots, fix the root cause in CSS/TSX immediately and capture a fresh screenshot to confirm the fix before reporting completion to the user.
