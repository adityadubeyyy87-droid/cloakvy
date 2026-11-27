# Cloakvy — Logo

## Primary mark: "Cloak-V Shield"

- **Shield** = privacy / protection
- **Bold V** = the cloak opening + the **V** in Cloakvy (also resembles a subtle check)
- **Teal eye-dot** = hidden/private signal — also the brand accent

| Token | Hex | Use |
|---|---|---|
| Cloak Navy (top) | `#0B1D3A` | Icon background, V mark |
| Deep Blue (bottom) | `#143A6B` | Icon gradient base |
| Signal Teal | `#14B8A6` | Eye-dot accent only |
| White | `#FFFFFF` | Shield + text on dark |

## Files

| File | Use |
|---|---|
| `cloakvy-icon.svg` | App/plugin icon, web/favicon (vector, scalable) |
| `cloakvy-logo.svg` | Mark + "Cloakvy / Private by design" lockup |
| `cloakvy-icon-512.png` | Store icon, social avatar, high-res display |
| `cloakvy-icon-128.png` | Small UI, marketplace listing |
| `cloakvy-preview.html` | Open in browser to compare 3 concepts + colors |
| `generate_logo.py` | Rebuild PNGs: `python logo/generate_logo.py` |

## Concepts (open `cloakvy-preview.html`)

1. **Primary: Cloak-V Shield ★** (recommended) — reads at 16px, distinctive V ties to the name.
2. **C + Eye** — more corporate "C" monogram.
3. **Hood wave** — warmest/hooded-cloak mood.

## Usage rules

- Keep clear space around the mark = height of the teal dot on all sides.
- Never change the V color/width, never stretch or rotate.
- On light backgrounds, use the full navy tile; do NOT place the white shield on white.
- For a transparent-mark version, remove the `<rect>` tile from the SVG.

## Applying to the extension (optional next step)

To use as your browser-extension icon set, copy the 512 PNG as the source for 16/32/48/128 sizes (or regenerate with `generate_logo.py`) into `icons/` and update `manifest.json` `icons` + `action.default_icon`. Renaming the product to **Cloakvy** would also mean updating `manifest.json` (`_locales/en/messages.json`), `README.md`, and the Chrome Web Store title.
