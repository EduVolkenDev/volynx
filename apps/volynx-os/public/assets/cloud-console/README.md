# VOLYNX Cloud Console assets

This directory contains assets that belong to the authenticated Cloud Console
surface. It is intentionally separate from marketing imagery and tenant-owned
product assets.

## Identity rules

- Keep `VOLYNX CLOUD` as the product lockup and `Console` as its descriptor.
- Reuse the approved VOLYNX mark when a mark is needed; do not redraw or
  rasterise a new official logo here.
- Use the gold accent for brand, focus, active navigation, and primary actions.
- Keep operational state colours semantic: status is always communicated with
  an icon and text as well as colour.
- Prefer SVG for interface states, diagrams, and line work. Use raster only
  for social or Open Graph exports.
- Decorative surfaces must remain low contrast so data remains the visual
  priority.

## Asset groups

- `surfaces/`: restrained backgrounds used behind the Console shell or auth
  entry points.
- `states/`: empty, unknown, and not-configured illustrations. These must not
  imply that an unconnected provider is healthy.
- `diagrams/`: explanatory infrastructure and lifecycle diagrams for docs and
  guided setup.
- `social/`: later exports for Open Graph and documentation previews.

The current interface already defines the source-of-truth Console tokens in
`app/console/console.css`. New assets should not introduce a second palette.
