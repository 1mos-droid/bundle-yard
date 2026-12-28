# Design

**Idea:** a tape measure. You pull a tape to pick how much data you want, and a bar grows above it. On ordinary days the shop is plain: one flat colour, the network's own. On Ghana's public holidays it dresses up in the colour and the picture of the day.

**Phone first:** the whole purchase fits on one phone screen, with the pay button at the thumb. Wide screens get the same page with more room, not another page.

- **Colour:** `[data-net]` on `<body>` sets `--net`, `--net-deep` and `--on-net` (MTN yellow, Telecel red, two AT blues, own green). They're registered as colours, so a change cross-fades. Colours are flat. Neutrals use `light-dark()`.
- **Days:** `src/days.ts` knows the holidays and puts `data-day` on `<html>`. `style.css` then sets `--day` (the colour) and `--art` (the picture). The page takes the day's colour. The network buttons and the pay button keep the network's.
- **Pictures:** `public/days/*.svg`, 480 by 160, drawn flat, and the right edge has to meet the left. `--from` slides one until its best part shows at 5GB on a phone. To add a day: a picture, a line in `LOOKS`, a line in `style.css`. `test/days.test.ts` checks that they agree.
- **Type:** Archivo, self-hosted. Wide and heavy for headings, sizes and prices. Normal width for everything you read or type. `archivo-cedi.woff2` holds only the ₵.
- **Shape:** ruled lines and small corners. No shadows, gradients or floating cards.
- **Signature parts:** the tape, the giant size above it, the bar that fills as an order moves (`scene()` in `src/views/ui.ts`), the Delivered tag.
- **Prices:** always `GH₵`, with the price per GB below, so sizes can be compared. MTN comes first everywhere.
- **Words:** say what happens, in short sentences. Headings name the thing ("All prices"), they don't sell it.
- **Components:** every shared one lives in `src/views/ui.ts`: fields, confirm sheets, badges, rows, chart, empty states, list search and filters. Reuse them before adding another.
- **Icons:** Lucide, in `public/icons.svg`. Only on controls and navigation, never as decoration. No emoji as icons.
- **Leave out:** a badge above the headline, rows of statistics, grids of icon cards, phone mockups, and any invented review, sales count or delivery time.
- **Rules:** touch targets are at least 44px, and hover colours only apply where there is a mouse. Errors sit beside their field. Every action that moves money or can't be undone asks first.
- **No inline styles or scripts:** the security policy blocks them. Set changing values from `public/app.js`.
