# Bundle Yard

A data bundle shop for Ghana. Buyers pay with Paystack, bundles are delivered through the Myztadata Console API,
and anyone can register to sell from their own store link at their own prices.

## Run it

Needs [Bun](https://bun.sh).

```sh
bun install
cp .env.example .env     # then fill in the two keys
bun run create-admin
bun run start
```

`bun run test` and `bun run check` run the tests and the type check. The tests use stand-ins for both services and never spend money.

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
