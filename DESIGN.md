# Design

**Idea:** a painted kiosk. The network you pick paints the counter, the price board stands on it, and the order slip beside it shows what will be sent, and to whom, before you pay.

**Where the layout comes from:** data shops in Ghana share one order, and buyers already know it: a thin status bar, networks, a price list, how it works, selling your own, questions, WhatsApp. We keep that order and make each part plainer.

- **Colour:** `[data-net]` on `<body>` sets `--net`, `--net-deep` and `--on-net` (MTN yellow, Telecel red, AT blue, own green). They're registered as colours, so a change cross-fades. The paint is flat. Seller and admin pages use the green. Neutrals use `light-dark()`.
- **Type:** Archivo, self-hosted. Condensed and heavy for headings, sizes and the bundle in hand, like a signboard. Normal width for everything you read or type. `archivo-cedi.woff2` holds only the ₵.
- **Shape:** ruled lines and small corners. No shadows, gradients or floating cards.
- **Signature parts:** the paint, the price board with its network tabs, the SIM (`sim()` in `src/views/ui.ts`), the Delivered stamp.
- **Prices:** always `GH₵`, with the price per GB below, so sizes can be compared. MTN comes first everywhere.
- **Words:** say what happens, in short sentences. Headings name the thing ("All prices"), they don't sell it.
- **Components:** every shared one lives in `src/views/ui.ts`: fields, confirm sheets, badges, rows, chart, empty states, list search and filters. Reuse them before adding another.
- **Icons:** Lucide, in `public/icons.svg`. Only on controls and navigation, never as decoration. No emoji as icons.
- **Leave out:** a badge above the headline, rows of statistics, grids of icon cards, phone mockups, and any invented review, sales count or delivery time.
- **Rules:** touch targets are at least 44px. Errors sit beside their field. Every action that moves money or can't be undone asks first.
- **No inline styles or scripts:** the security policy blocks them. Set changing values from `public/app.js`.
