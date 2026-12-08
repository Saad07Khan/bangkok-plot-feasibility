---
paths:
  - 'src/ui/**'
  - 'src/**/*.css'
  - 'src/App.tsx'
  - 'index.html'
---

# UI

Use the tokens in `src/ui/tokens.css`. Never hard-code a colour, size, radius or shadow in a component.

## Look

- Font: Exo 2, everywhere.
- White background. Text near-black.
- Buttons: black fill with white text, or white fill with a black outline. Radius 8px, never pill-shaped.
- Cards: rounded (16px), soft shadow, lift slightly on hover. No lift when the user prefers reduced motion.
- Icons: outline SVGs in `src/ui/icons.tsx`, shapes from Lucide (ISC, `licenses/lucide.txt`). 24 x 24 viewBox, no fill, `currentColor` stroke 1.5, round caps and joins, `aria-hidden`. Colour `--color-icon` (#292D32).
- Metrics (floor area, floors, open space and so on) show their icon in a grey circle, left of the label and value.
- Build our own components. No shadcn or other kits.

## Copy

- Crisp, human, short. Say it once. Never over-explain.
- No numbered labels like "01", "02".
- No em dashes. Use a comma, a full stop or "to".
- No eyebrows (small kicker text above a heading).

## Sizes, from published guidelines

| What             | Value                                                                                                                                                                                                         | Source                                                                                                                                                                                                                                                                                   |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Breakpoints      | compact < 600, medium 600 to 839, expanded 840 to 1199, large 1200 to 1599, extra-large 1600+                                                                                                                 | [M3 breakpoints](https://m3.material.io/foundations/layout/breakpoints/overview)                                                                                                                                                                                                         |
| Page margins     | None around the workspace: map, dock and panel sit flush to the window edges at Saad's request. Inside cards 12 to 16px                                                                                       | M3 [compact](https://m3.material.io/foundations/layout/breakpoints/compact), [medium](https://m3.material.io/foundations/layout/breakpoints/medium)                                                                                                                                      |
| Side panel width | Checks right, flush to the window edge: 380px at large, 440px at extra-large; below large it sits under the map. Inputs, concepts, adjust and metrics sit in a full-width bottom dock under the map and panel | Widened from M3 (360, 412) at Saad's request, twice, so check labels and values fit on one line                                                                                                                                                                                          |
| Line length      | 40 to 60 characters                                                                                                                                                                                           | [M3 breakpoints overview](https://m3.material.io/foundations/layout/breakpoints/overview)                                                                                                                                                                                                |
| Type (size/line) | display-s 36/44, headline-m 28/36, headline-s 24/32 (page only). Panels use the dense product set: title-l 16/22, title-m 14/18, body-l 14/20, body-m 14/18, body-s 12/16, label-l 14/18                      | [M3 type scale](https://m3.material.io/styles/typography/type-scale-tokens) for page titles; [Carbon productive type](https://carbondesignsystem.com/elements/typography/type-sets/) for panels, at Saad's request                                                                       |
| Spacing          | 4px base: 4, 8, 12, 16, 24, 32, 48, 64                                                                                                                                                                        | Our choice; matches the M3 margin and type values above                                                                                                                                                                                                                                  |
| Target size      | at least 24 x 24px (AA). We use 32px on desktop (Carbon small field), 44px on touch                                                                                                                           | [WCAG 2.2 SC 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html), [Carbon text input](https://carbondesignsystem.com/building-blocks/core/components/text-input), [Apple HIG 44pt](https://developer.apple.com/design/human-interface-guidelines/accessibility) |
| Text contrast    | at least 4.5:1                                                                                                                                                                                                | [WCAG 2.2 SC 1.4.3](https://www.w3.org/TR/WCAG22/#contrast-minimum)                                                                                                                                                                                                                      |

Type sizes are the same on every device (M3 sizes are fixed). Only the page title steps down on compact: display-s to headline-m.
