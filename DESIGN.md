# Design

**Idea:** the network you pick paints the page, and the SIM card shows exactly what will be sent, to whom, before you pay.

- **Colour:** `[data-net]` on `<body>` sets `--net`, `--net-deep` and `--on-net` (MTN yellow, Telecel red, AT blue, own green). They're registered as colours, so a change cross-fades. Seller and admin pages use the green. Neutrals carry a slight green tint and use `light-dark()`.
- **Type:** Gabarito 800 for headings, sizes and money. Onest for everything else. Both are self-hosted.
- **Signature parts:** the SIM (`sim()` in `src/views/ui.ts`), the draggable signal bars, rolling digits, the sliding tab pill, the Delivered stamp.
- **Components:** every shared one lives in `src/views/ui.ts`: fields, confirm sheets, badges, rows, chart, empty states, list search and filters. Reuse them before adding another.
- **Icons:** Lucide, in `public/icons.svg`. No emoji as icons.
- **Rules:** touch targets are at least 44px. Errors sit beside their field. Every action that moves money or can't be undone asks first. Never show invented reviews, sales counts or delivery times.
- **No inline styles or scripts:** the security policy blocks them. Set changing values from `public/app.js`.
