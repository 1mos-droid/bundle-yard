# Design

**Idea:** a real yard with bundles in it. A kiosk stands in its yard, the way data is sold all over Ghana. You pick a size and that much is stacked in front of it. When you've paid, a taxi drives it to your phone.

**On ordinary days** the kiosk is painted in the network's colours. **On public holidays** the yard is dressed for the day, and the sign over the counter greets people.

**Phone first:** the whole purchase fits on one phone screen, with the pay button at the thumb. Wide screens show the yard large, with the counter beside it.

- **Colour:** `[data-net]` on `<body>` sets `--net`, `--net-deep` and `--on-net` (MTN yellow, Telecel red, two AT blues, own green). They're registered as colours, so a change cross-fades. Neutrals use `light-dark()`. The page behind the yard is one colour with a soft light on it (`--light`).
- **Days:** `src/days.ts` knows the holidays and puts `data-day` on `<html>`. `style.css` then sets `--day`, and the page takes that colour. The counter, the network buttons and the pay button keep the network's.
- **Pictures:** `public/yard/*.webp`, drawn with Blender by `art/`. They're cut out, with their own shadows, so they stand on any colour. `art/kit.py` has the things (kiosk, taxi, goat, palms), `art/days.py` the holidays, `art/yard.py` the scenes and cameras. `art/draw.sh` draws them, all or some.
- **To add a day:** a function in `art/days.py`, its pictures, a line in `LOOKS` in `src/days.ts`, a line in `style.css`. `test/days.test.ts` checks that they agree.
- **The sign:** blank in the pictures, lettered by the page (`sign()` in `src/views/ui.ts`), so every seller has their own name over the counter. If the kiosk moves in a picture, `art/yard.py` prints the new corners for `SIGNS`.
- **The pile:** five heights in each network's colours, laid over the yard. `PILES` in `src/views/ui.ts` says which size gets which.
- **Type:** Paytone One for names, headings, sizes and prices: round and heavy, like signwriting. It has one weight, so never make it bold. Onest for everything you read or type. `nunito-cedi.woff2` holds only the ₵ that Onest lacks.
- **Shape:** round corners. Sizes are price tags with a hole. An awning marks where the shop's counter begins, on the page, on dialogs and above the footer.
- **Motion:** bundles drop onto the pile, the kiosk is repainted, the taxi moves along the road. Nothing moves for people who asked for less motion.
- **Prices:** always `GH₵` where you pay, with the price per GB beside the sizes, so they can be compared. MTN comes first everywhere.
- **Words:** say what happens, in short sentences. Headings name the thing ("All prices"), they don't sell it.
- **Components:** every shared one lives in `src/views/ui.ts`: fields, confirm sheets, badges, rows, chart, empty states, list search and filters. Reuse them before adding another.
- **Icons:** Lucide, in `public/icons.svg`. Only on controls and navigation, never as decoration. No emoji as icons.
- **Leave out:** a badge above the headline, rows of statistics, grids of icon cards, stock photos, network logos, kente, and any invented review, sales count or delivery time.
- **Rules:** touch targets are at least 44px, and hover colours only apply where there is a mouse. Errors sit beside their field. Every action that moves money or can't be undone asks first.
- **Weight:** a first visit on a phone loads one small yard and one pile. The rest waits until the page has settled, and isn't fetched at all when the phone is saving data.
- **No inline styles or scripts:** the security policy blocks them. Set changing values from `public/app.js`.
