# Bundle Yard

A data bundle shop for Ghana. Buyers pay with Paystack, bundles are delivered through the Myztadata Console API,
and anyone can register to sell from their own store link at their own prices.

<p align="center"><a href="demo/phone.mp4"><img src="demo/phone.gif" width="320" alt="On a phone: bundles pile up in front of the kiosk as the size grows, a taxi takes the order to the phone, then the yard on six public holidays"></a></p>

On ordinary days the kiosk wears the network's colours. On Ghana's public holidays the yard is dressed for the day. Here it is on a computer, on Independence Day:

[![On a computer: buying a bundle on Independence Day, then a seller's store](demo/desktop.gif)](demo/desktop.mp4)

The shop in the films has sample prices and skips Paystack's page. Watch them as videos: [phone](demo/phone.mp4), [computer](demo/desktop.mp4).

## Run it

Needs [Bun](https://bun.sh).

```sh
bun install
cp .env.example .env     # then fill in the two keys
bun run create-admin
bun run start
```

`bun run test` and `bun run check` run the tests and the type check. The tests use stand-ins for both services and never spend money.

To look around without any keys, run `bun demo/stage.ts`. It opens a shop with sample prices, orders and a seller, and prints the
logins. Nothing in it is real, and it's gone when you stop it.

Add `--day=christmas` to see it dressed for a holiday. The names are in `src/days.ts`.

Set `SUPPORT_WHATSAPP` in `.env` to your own number to show a WhatsApp link on your shop. Seller stores show the seller's number.

## Holidays

The shop follows the calendar by itself: New Year, Constitution Day, Independence Day, Good Friday to Easter Monday, both Eids and
Shaqq Day, May Day, Republic Day, Founders' Day, Farmers' Day, Christmas and Boxing Day. It changes at midnight in Ghana.

Eid is worked out ahead, but the moon decides, so it can be a day out. The government also moves some holidays to a Friday or Monday.
When that happens, choose the look for the day under Admin > Settings > Today's look. Your choice ends at midnight.

The pictures are in `public/yard`, and nothing needs to be drawn to run the shop. To change one, edit the scenes in `art` and draw it
again with Blender. `art/draw.sh` says how.

## How money moves

| Per order | Hub store | Seller store |
|---|---|---|
| Buyer pays | cost + your store markup (10%) | the seller's price |
| You pay Myztadata | cost | cost |
| Paystack's 1.95% | from your markup | from the seller's profit |
| Seller earns | nothing | price - (cost + seller markup, 5%) - 1.95% |

Prices round up to 10 pesewas. Change the markups under Admin > Settings. Seller profit is added when an order is
delivered and removed if it's later refunded. You send withdrawals by hand, then mark them as paid.

Paystack settles to your bank, while bundles are bought from your Myztadata wallet, so **keep that wallet topped up**.
Checkout refuses a bundle the wallet can't cover.

## When something fails

Orders that fail after payment appear under Admin > Orders, where you can send again, refund or mark as delivered.
If a reply from Myztadata is lost, the order is retried with the same key, so it can't be bought twice.

## Putting it online

1. Run one instance on a server with a persistent disk, behind HTTPS. Don't run two: the order queue assumes one process.
2. Set `BASE_URL` to the public https address. Behind a reverse proxy, also set `TRUST_PROXY=1`.
3. In Paystack, set the webhook URL to `https://your-domain/webhooks/paystack`.
4. In Admin > Settings, choose **Connect updates** to receive Myztadata's delivery updates.
5. Back up the SQLite file (`DATABASE_PATH`) regularly. It holds every order and seller balance.

Orders go out one at a time, about 14 a minute, to stay inside Myztadata's limit of 20 requests a minute.

## Making the films again

[Showrun](https://github.com/1mos-droid/showrun) plays `demo/phone.yaml` and `demo/desktop.yaml` on a hidden screen and makes the GIFs and the videos.
With a built copy of it on Linux:

```sh
demo/shoot.sh ../showrun          # or only one: demo/shoot.sh ../showrun phone
```
