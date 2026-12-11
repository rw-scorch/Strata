# Supporter rank (Stripe)

Strata sells a monthly Supporter subscription through Stripe Checkout. No keys are stored in the code: everything comes from Cloudflare secrets.

## Perks
1) One online world hosted free for as long as the membership runs. See "Free hosting" below.
2) Ten times the Amethyst Shards earned from playing on the official SMP.
3) A welcome package of 1150 Amethyst Shards, given once per account.
4) Group teleport requests: `/tpahere @a`, `/tpa @p`, `/tpa @r` and filters such as `/tpahere @a[distance=..50]`. Each player still has to accept. One group request a minute.
5) Two extra homes in every world, on top of the world's home limit.
6) A bigger minimap that zooms out three times further on the full map.
7) A gold star next to your name, in chat and above your head.
8) A name colour you choose from the profile screen.

Perks are tied to the signed-in account. Guests cannot subscribe.

Until `STRIPE_SECRET_KEY` is set, the Supporter section is hidden from the Profile screen and no paid feature is shown anywhere. Stripe lets people aged 13 to 17 open a standard account, but a parent or legal guardian has to be added as the account's owner before it can take payments or pay out.

## Setting it up
1) In the Stripe dashboard, start in **test mode**.
2) Add the secret key as a Cloudflare secret. Run `npx wrangler secret put STRIPE_SECRET_KEY` and paste the key (it starts with `sk_test_` in test mode) when asked. Never paste it into chat, code or a commit.
3) In Stripe, go to Developers, then Webhooks, and add an endpoint:
   - URL: `https://<your site>/api/stripe/webhook`
   - Events: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`
4) Copy that endpoint's signing secret (it starts with `whsec_`) and run `npx wrangler secret put STRIPE_WEBHOOK_SECRET`.
5) Set the price. Choose one of these:
   - Create a recurring monthly Price in Stripe and put its `price_...` id in `STRIPE_PRICE_ID` under `vars` in `wrangler.jsonc` (price ids are not secret). The live site uses a $5 USD a month Price from version 1.0.1. If your Price is not 500 cents, also set `SUPPORTER_AMOUNT` to the same amount in cents so the price shown in the game matches what Stripe charges.
   - Or leave `STRIPE_PRICE_ID` empty, and Strata creates the line item itself at 500 cents USD a month.
   - The built-in amount defaults to 500 cents USD a month. Change that with the `SUPPORTER_CURRENCY` (for example `nzd`) and `SUPPORTER_AMOUNT` (in cents) variables in the Cloudflare dashboard.
6) In Stripe, under Settings, then Billing, then Customer portal, turn the portal on so players can cancel or update their card from the game.
7) Test with Stripe's test card `4242 4242 4242 4242`. When it works, repeat steps 2 to 5 with your live keys.

## How it works
- `POST /api/supporter/checkout` checks the player's account, then creates a Checkout Session in subscription mode. The player's id is stored on the session and on the subscription.
- `POST /api/stripe/webhook` checks the `Stripe-Signature` header with the signing secret. It rejects anything older than 5 minutes and ignores events it has already handled. It then records the subscription's status and the end of the paid period in the Accounts Durable Object.
- A player counts as a Supporter while the subscription is active, trialing or past due, and the paid period has not ended more than 3 days ago.
- World rooms look up the status when a player joins.
- `POST /api/supporter/portal` opens the Stripe customer portal.

## Price changes and existing members
Changing the price only affects people who subscribe after the change. Anyone who already subscribed keeps paying the price they signed up at until their subscription is changed in Stripe. Stripe does not announce a price change for you, so tell members before you move them. When the price went to $5 in December 2026 there were no subscriptions on the old $2 price, so nobody had to be moved.

## Free hosting
- When a Supporter joins an online world they own, the world is covered until the end of their paid period. The cover is renewed each time the period renews, without the owner needing to log in.
- Each Supporter has one free world at a time. The first world they join as owner takes the slot. If that world has not been visited by its owner for 30 days, the next world they join takes the slot instead.
- The owner must be signed in to the same account that holds the membership. A world made as a guest cannot be covered.
- If the membership ends, the world follows the normal hosting rules from that date: it freezes after the grace period and is deleted 60 days later unless hosting is paid or the membership is renewed. Joining a frozen world with an active membership unfreezes it.

## Shards
- Play on the official SMP pays 10 shards each time instead of 1.
- The welcome package is recorded against the account, so cancelling and subscribing again does not pay it twice. Accounts that were already Supporters before version 1.0.0 get it the next time they join a world or open the shop.
