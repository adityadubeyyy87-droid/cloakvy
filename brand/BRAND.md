# AI Prompt Firewall — Brand Identity (Studio Final)

**Selected direction: 01 "A-Filter Lens"** — see `concepts/CONCEPTS.md` for the three directions and the critical comparison.

## 1. The symbol

A bold geometric **A** whose crossbar is a **vertical firewall membrane** (cobalt) with a single white **packet dot** at the inspection point.

- **A** = AI + the intelligent layer. One continuous heavy stroke — the most legible letterform at 16px.
- **Membrane** = the firewall. It *replaces* the crossbar, so the filter is not decoration, it's structure.
- **Dot** = one inspected prompt/packet, caught in the slit. Micro-accent, never a gradient.

Proportions are on a 512 grid: A legs stroke 56, membrane 30×112, dot Ø38, apex 136, feet 384. No shield, no padlock, no tick, no glow, no gradients on the glyph.

## 2. Colour palette

| Token | Hex | Role |
|---|---|---|
| **Midnight Ink** | `#081221` | App tile, primary text on light, dark surfaces. Deep near-black navy — quiet authority, not hacker green. |
| **Cobalt Signal** | `#2F5BFF` | The membrane. Trust + innovation + "filtered". Never used for body text. |
| **Ice Mist** | `#F8FAFC` | Primary glyph + wordmark on dark; light surfaces. |
| **Steel Grey** | `#94A3B8` | Secondary text, captions, dividers. Never the glyph. |
| **Violet Signal** | `#7C5CFF` | *Supporting only* (UI highlights, concept exploration). **Not** part of the final glyph. |

Rules: glyph is always 100% flat fill. If you use a gradient, it may only be the tile background (Midnight → #0F2340) — never across the A. No neon, no glow.

## 3. Typography

**Primary: Inter** (free, Google Fonts / rsms) — contemporary geometric-humanist sans, the default voice of modern SaaS and dev tooling. Fallbacks: `Segoe UI`, `system-ui`, `Helvetica Neue`.

| Use | Spec |
|---|---|
| Wordmark | Inter **700**, ALL CAPS, tracking **+8%** (`letter-spacing: 0.08em`), stacked `AI PROMPT / FIREWALL` |
| Headlines | Inter 600, sentence case, tracking −2% |
| UI / body | Inter 400/500, 15/1.5 |
| Captions / legal | Inter 400, Steel Grey, 12–13px |

The vector lockups (`final/svg/aipf-logo-*.svg`) specify `Inter, Segoe UI, system-ui` so they render correctly even before Inter is installed. PNG lockups in this pack were rendered with Segoe UI Bold as the closest system stand-in — install Inter and re-render from the SVG masters for production press.

Secondary (shortened) lockup: symbol + **Firewall** only — for headers, watermarks and dense UI. Never use "APF" alone.

## 4. Logo architecture

| Variant | Asset |
|---|---|
| **App icon (tile)** | `final/svg/aipf-icon.svg` · `final/png/icon-512.png` (and 256/128/48/32/16) · drop-in copy in `final/extension-icons/` |
| **Symbol only (transparent)** | `final/svg/aipf-symbol-dark.svg` / `-light.svg` · `final/png/symbol-white-512.png` / `symbol-midnight-512.png` |
| **Primary lockup — on dark** | `final/svg/aipf-logo-dark.svg` · `final/png/logo-dark-2400.png` |
| **Primary lockup — on light** | `final/svg/aipf-logo-light.svg` · `final/png/logo-light-2400.png` |
| **Monochrome (single ink)** | `final/svg/*mono*.svg` · `final/png/icon-mono-*.png`, `symbol-mono-*.png` — membrane rendered as **negative space** |

In mono, the slit is cut out of the A (paper/ground colour) and the packet dot stays in ink — the firewall survives single-colour reproduction.

## 5. Construction & sizes

- **Clear space:** height of the packet dot on all sides of the symbol.
- **Minimum size:** symbol 16px (icon only); full lockup 96px wide. Below 16px, never use the lockup.
- **App icon optical size:** the glyph sits at ~62% of the tile width so the A breathes at 48px and below.
- **Favicon / extension icons:** use `final/extension-icons/icon16/32/48/128.png` (keep the tile — transparent outside the rounded corner).

## 6. Motion / behaviour (optional)

- Symbol: one 180ms fade of the packet dot (0→50% opacity pulse) on "scan". Nothing rotates, spikes, or glows. Respect `prefers-reduced-motion`.

## 7. Do / Don't

- ✅ Cobalt only on the membrane. ✅ Flat fills. ✅ Ink-on-Ice or Ice-on-Midnight.
- ❌ No shield/padlock overlays, no drop shadows, no bevels, no recolouring the membrane, no stretching the A, no gradient across the glyph, no typewriter/monospace wordmarks.

## 8. Assets inventory

```
brand/
  brand-board.html        ← open in a browser: full presentation + mockup
  BRAND.md                ← this file
  generate_brand.py       ← regenerate every PNG/SVG here
  concepts/
    direction-01.svg / -02.svg / -03.svg   ← 3 explored directions
    direction-01-icon-512.png (…02, …03)
    CONCEPTS.md
  final/
    svg/    aipf-icon.svg, aipf-symbol-*.svg, aipf-logo-*.svg, aipf-*mono*.svg
    png/    icon-16…512.png, symbol-*.png, logo-dark/light-*.png, icon-mono-*.png
    extension-icons/  icon16/32/48/128/256/512.png  ← copy into extension icons/
```

Regenerate: `python brand/generate_brand.py` (requires Python + Pillow).

## 9. Applying to the extension (next step, not done silently)

To adopt in the product, copy `final/extension-icons/icon16/32/48/128.png` over `icons/`, then `npm run build` + `node build.mjs --prod` and re-upload the zip. The `manifest.json` name stays "AI Prompt Firewall — Privacy for AI Chat" unless you also rename the product.
