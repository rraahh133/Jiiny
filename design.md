---
version: 1.0
name: Jiiny-Kroombox-design
description: Jiiny Kroombox desktop app design system, derived from kroombox.com. A calm, airy, light-first interface on a white/cream canvas with soft periwinkle sky washes, frosted-glass chrome, deep Kroombox Navy for primary actions and a small coral-orange accent for eyebrow labels and live signals. Space Grotesk headlines, Geist body, JetBrains Mono for labels, ids, code and numbers. Dark mode mirrors kroombox.com's zinc dark tokens.

colors:
  navy: "#133c7e"            # primary brand: primary buttons, icon tiles, links, selected states
  navy-hover: "#1f4f9e"
  navy-deep: "#0d2854"       # pressed primary, dark-mode tile base
  navy-ink: "#070d1f"        # deepest navy for dark-mode glows
  blue: "#4a7ad4"            # secondary brand: gradient end, focus ring, running state
  blue-mid: "#3a68c0"
  periwinkle: "#8fb0ff"      # sky washes, decorative dots, dark-mode link text
  periwinkle-soft: "#9db8ff"
  indigo-glow: "#6881f8"
  coral: "#e8400d"           # accent: eyebrow labels, live/streaming dot, conflicts, failed
  coral-deep: "#b8320a"
  coral-soft: "#ff7a4d"
  canvas: "#ffffff"          # light page floor
  cream: "#f6f5f3"           # alternate band / tool cards (kroombox "cream-wash")
  hairline: "#ecebea"        # 1px borders on light
  ink: "#111111"             # headlines on light
  ink-soft: "#12141a"
  body: "#3f4654"            # running text on light
  muted: "#6d6c6b"
  muted-2: "#5c5b5a"
  slate: "#8a9cc7"           # muted bluish meta text (labels only)
  success: "#10b981"
  warning: "#f59e0b"
  danger: "#e8400d"          # reuses coral, never a second red
  dark-canvas: "#09090b"
  dark-top: "#12141a"
  dark-surface: "#18181b"
  dark-elevated: "#202024"
  dark-hairline: "rgba(255,255,255,0.10)"
  dark-body: "#e4e4e7"
  dark-muted: "#a1a1aa"

typography:
  display:   { fontFamily: "Space Grotesk, sans-serif", fontSize: 32px, fontWeight: 500, lineHeight: 1.1, letterSpacing: -0.02em }
  title-lg:  { fontFamily: "Space Grotesk, sans-serif", fontSize: 22px, fontWeight: 500, lineHeight: 1.2, letterSpacing: -0.01em }
  title-md:  { fontFamily: "Space Grotesk, sans-serif", fontSize: 17px, fontWeight: 500, lineHeight: 1.3 }
  title-sm:  { fontFamily: "Space Grotesk, sans-serif", fontSize: 15px, fontWeight: 500, lineHeight: 1.35 }
  body:      { fontFamily: "Geist, Inter, system-ui, sans-serif", fontSize: 14px, fontWeight: 400, lineHeight: 1.6 }
  body-sm:   { fontFamily: "Geist, Inter, system-ui, sans-serif", fontSize: 13px, fontWeight: 400, lineHeight: 1.5 }
  button:    { fontFamily: "Geist, Inter, system-ui, sans-serif", fontSize: 13px, fontWeight: 600, lineHeight: 1 }
  eyebrow:   { fontFamily: "JetBrains Mono, monospace", fontSize: 10.5px, fontWeight: 500, letterSpacing: 0.28em, textTransform: uppercase }
  mono:      { fontFamily: "JetBrains Mono, monospace", fontSize: 12.5px, fontWeight: 400, lineHeight: 1.55 }
  stat:      { fontFamily: "Space Grotesk, sans-serif", fontSize: 26px, fontWeight: 700, lineHeight: 1, letterSpacing: -0.02em }

rounded: { sm: 8px, md: 10px, lg: 14px, xl: 20px, xxl: 24px, pill: 9999px }

spacing: { xxs: 4px, xs: 8px, sm: 12px, md: 16px, lg: 24px, xl: 32px, xxl: 48px }

effects:
  glass-light: "background: rgba(255,255,255,0.70); backdrop-filter: blur(24px) saturate(140%); border: 1px solid rgba(17,17,17,0.06)"
  glass-dark: "background: rgba(24,24,27,0.62); backdrop-filter: blur(24px) saturate(140%); border: 1px solid rgba(255,255,255,0.08)"
  sky-wash: "radial-gradient(1200px 600px at 20% -10%, rgba(143,176,255,0.35), transparent 60%), radial-gradient(900px 500px at 90% 0%, rgba(104,129,248,0.18), transparent 60%), linear-gradient(#f4f6ff, #ffffff 55%)"
  sky-wash-dark: "radial-gradient(1000px 500px at 15% -10%, rgba(19,60,126,0.45), transparent 60%), radial-gradient(800px 400px at 90% 0%, rgba(74,122,212,0.18), transparent 60%), linear-gradient(#12141a, #09090b 60%)"
  grid-pattern: "1px dots #11111114 every 16px (dark #ffffff0d), masked to fade out toward the edges"
  shadow-card: "0 24px 60px -34px rgba(19,60,126,0.35)"
  shadow-float: "0 30px 70px -30px rgba(19,60,126,0.60)"
  shadow-button: "0 10px 24px -10px rgba(19,60,126,0.70)"
  glow-live: "0 0 15px #133c7e (dark: 0 0 18px rgba(74,122,212,0.6))"
  focus-ring: "0 0 0 3px rgba(74,122,212,0.35)"
  motion: "180ms cubic-bezier(.2,.8,.2,1); fades and 4-8px rises only; respect prefers-reduced-motion"

components:
  app-shell:        "page floor = sky-wash (light) / sky-wash-dark; panes sit on it"
  rail:             "72px glass column, 12px inset from the window edge, rounded xl, Kroombox-style mark on top; nav items 44px icon + 10px label; active = navy text on rgba(19,60,126,0.07) with a 3px navy indicator"
  top-bar:          "floating glass bar (rounded xl, shadow-card) at the top of the pane: title in title-md, mono meta under it, actions right"
  card:             "white (dark: dark-surface), 1px hairline, rounded xl, padding 24px; shadow-card only when floating over the sky wash"
  icon-tile:        "40px square, rounded md, linear-gradient(135deg, #133c7e, #4a7ad4), white 18px line icon, shadow-button"
  button-primary:   "navy bg, white text, rounded pill, height 36px, padding 0 18px, shadow-button; hover navy-hover; pressed navy-deep"
  button-secondary: "white bg (dark: dark-elevated), ink text, 1px hairline, rounded pill"
  button-ghost:     "transparent, body text, hover rgba(19,60,126,0.06)"
  eyebrow-pill:     "coral text in eyebrow type, 1px rgba(232,64,13,0.25) border, rgba(232,64,13,0.04) bg, rounded pill, padding 4px 12px"
  input:            "white bg (dark: dark-surface), 1px hairline, rounded md, height 40px; focus border blue + focus-ring"
  composer:         "floating glass card at the bottom of the chat (rounded xxl, shadow-float), textarea + round 36px navy send button"
  message-user:     "right-aligned bubble, navy bg, white text, rounded lg with a 6px bottom-right corner, max 80% width"
  message-agent:    "left, no bubble: 28px icon-tile avatar + 'JIINY' eyebrow + time, body text directly on the pane"
  tool-card:        "cream bg (dark: dark-surface), hairline, rounded lg, mono tool name, status dot right; expands to mono args/result"
  code-block:       "#0d1424 bg, #dbe4ff text, rounded md, mono; header row with the language as eyebrow"
  status-chip:      "pill with 6px dot + label: idle slate, running blue (pulsing dot), done success, failed/cancelled coral"
  agent-node:       "Orchestra card: icon-tile + role (title-sm) + task (body-sm) + status chip; running nodes get the glow-live ring; tree connectors 1px dashed periwinkle"
  stat-block:       "stat number in navy (dark: white) + eyebrow label beneath, like kroombox '24/7 · SERVER MONITORING'"
  kanban-column:    "glass column, rounded xl, eyebrow header with count; white cards inside"
  modal:            "glass panel, rounded xxl, shadow-float, backdrop rgba(9,9,11,0.25) + blur(4px)"
  empty-state:      "sky-wash panel with soft periwinkle dots, icon-tile, title-lg, one sentence, one primary button"
---

## Overview

Jiiny Kroombox takes its look from kroombox.com: light, open and quiet, with technical detail in
small mono labels. The canvas is white and cream with a soft periwinkle sky at the top of each
view. Chrome (rail, top bar, composer, modals) is frosted glass floating over that sky. Content
(cards, transcripts, kanban cards) is solid white with a hairline. Deep **Kroombox Navy**
(`#133c7e`) carries every primary action and selected state. **Coral** (`#e8400d`) is a small
accent for eyebrow labels, live dots and conflicts.

**Key characteristics**
- Light-first. Dark mode mirrors kroombox.com's zinc tokens and is equally finished.
- Two-layer depth: glass for chrome, solid surfaces for content. Never glass on glass.
- One brand gradient, `#133c7e → #4a7ad4`, used only on icon tiles and the logo mark.
- Space Grotesk for headings and numbers, Geist for reading, JetBrains Mono for ids, paths,
  tool names, code and the letter-spaced uppercase eyebrows.
- Shadows are long, soft and navy-tinted (`rgba(19,60,126,…)`), never grey or black.

## Colors

- **Navy** `#133c7e`: primary buttons, links, active nav, user bubbles, stat numbers.
- **Blue** `#4a7ad4`: gradient partner, focus ring, the `running` state.
- **Periwinkle** `#8fb0ff` / `#6881f8`: sky washes and decorative dots; link text in dark mode only.
- **Coral** `#e8400d`: eyebrow pills, streaming dot, path conflicts, failed state. At most one coral
  element per region; it is a spice, not a fill.
- **Neutrals**: canvas `#ffffff`, cream `#f6f5f3`, hairline `#ecebea`, ink `#111111`, body `#3f4654`,
  muted `#6d6c6b`, slate `#8a9cc7` for short meta labels.
- **Dark**: canvas `#09090b`, top `#12141a`, surface `#18181b`, elevated `#202024`, hairline
  `rgba(255,255,255,.10)`, body `#e4e4e7`, muted `#a1a1aa`. Navy stays the primary fill; links and
  selected text switch to periwinkle for contrast.

Contrast: body on canvas and white on navy pass WCAG AA. Never use periwinkle or slate for text
longer than a meta label on white.

## Typography

| Role | Font | Size / weight | Use |
|---|---|---|---|
| display | Space Grotesk | 32 / 500, -0.02em | empty-state and page heroes |
| title-lg | Space Grotesk | 22 / 500 | page titles |
| title-md | Space Grotesk | 17 / 500 | top-bar title, card titles |
| title-sm | Space Grotesk | 15 / 500 | agent node role, kanban card title |
| body | Geist | 14 / 400, 1.6 | transcript and paragraphs |
| body-sm | Geist | 13 / 400 | secondary text |
| button | Geist | 13 / 600 | buttons |
| eyebrow | JetBrains Mono | 10.5 / 500, 0.28em, UPPERCASE | section labels, column headers, speaker label |
| mono | JetBrains Mono | 12.5 / 400 | paths, ids, tool args, code |
| stat | Space Grotesk | 26 / 700 | metric numbers |

Bundle the fonts locally (desktop app, strict CSP): Space Grotesk 400/500/700, Geist 400/500/600
(Inter as fallback), JetBrains Mono 400/500, e.g. via `@fontsource` packages.

## Layout

- 4px base, scale 4 / 8 / 12 / 16 / 24 / 32 / 48.
- Shell: floating glass rail on the left (12px inset), main pane on the sky wash. Each view gets a
  floating glass top bar and a solid content area below it.
- Chat: session list as a glass column (280px), transcript column max 760px centered, composer
  floating 16px above the bottom.
- Orchestra: graph canvas with the dot grid pattern, node cards on it, side panel as a solid card,
  stat blocks for live metrics.
- Board: four glass columns on the sky wash, white cards inside.

## Elevation

| Level | Treatment | Use |
|---|---|---|
| 0 | sky-wash / cream floor | page background |
| 1 | solid white + hairline | cards, transcript, tool cards |
| 2 | glass + shadow-card | rail, top bar, session list, kanban columns |
| 3 | glass + shadow-float | composer, modals, popovers, toasts |

## Do

- Keep navy for actions and selection; let everything else stay neutral.
- Label sections with eyebrow pills (`SESSIONS`, `SUBAGENTS`, `ACTIVE CLAIMS`).
- Show live work with restrained motion: pulsing blue dot for running, soft navy glow on running
  agent nodes.
- Respect `prefers-reduced-motion`; every interactive element has a visible focus ring.

## Don't

- No purple/pink "AI" gradients, gradient text or neon. The only gradient fills are icon tiles and
  the sky wash.
- No glass on glass, and no glass behind long reading text.
- No black shadows, heavy borders, or emoji as icons (use line icons such as lucide).
- Coral never fills a large button and is never a second primary.
