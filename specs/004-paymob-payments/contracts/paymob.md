# Contract: Paymob (feature 004)

How the backend talks to Paymob, and how Paymob's notices come in (research R1–R3, R7, R10). Base
URL `PAYMOB_BASE_URL` (`https://accept.paymob.com` for test and live; the stand-in's address in
development, CI and `deploy/tests`, research R13). Amounts to and from Paymob are in piasters
(`amount_cents`); Casamia's amounts are whole pounds, so every amount sent is pounds × 100 and every
amount received must divide by 100. Each item marked **check in test mode** is confirmed with
Adel's test keys in phase 1, before anything is built on it, and a real recorded example becomes a
test fixture.

## Settings (`apps/backend/.env`, never committed)

| Name | What |
|---|---|
| `PAYMOB_BASE_URL` | As above |
| `PAYMOB_SECRET_KEY` | For intentions and refunds (`Authorization: Token …`) |
| `PAYMOB_PUBLIC_KEY` | For the Unified Checkout address |
| `PAYMOB_HMAC_SECRET` | To verify notices |
| `PAYMOB_API_KEY` | For the inquiry token only |
| `PAYMOB_INTEGRATION_IDS` | `card:123,apple_pay:456,wallet:789,valu:…,souhoola:…,seven:…`: the methods switched on |

With `PAYMOB_SECRET_KEY` empty, paying online is off: checkout answers `online_unavailable`, and
`/hooks/paymob` refuses every notice (401).

## Calls out

### Create an attempt (intention)

`POST {base}/v1/intention/`, `Authorization: Token {secret key}`, JSON:

```json
{
  "amount": 6950000, "currency": "EGP",
  "payment_methods": [123, 456, 789],
  "items": [{ "name": "Nile sofa", "amount": 6800000, "quantity": 1 },
            { "name": "Delivery, Alexandria", "amount": 150000, "quantity": 1 }],
  "billing_data": { "first_name": "Mona", "last_name": "Hassan", "email": "mona@example.com",
                    "phone_number": "+201001234567", "country": "EG", "state": "eg-alx",
                    "city": "Smouha", "street": "14 Victor Emmanuel St", "building": "5",
                    "floor": "3", "apartment": "7" },
  "special_reference": "payses_01J…",
  "notification_url": "{backend}/hooks/paymob",
  "redirection_url": "{storefront}/{locale}/checkout/paying",
  "expiration": 1800
}
```

- `items` add up to `amount`: a coupon discount goes in as one negative line "Code SHOWROOM10" only
  if Paymob accepts it (**check in test mode**), otherwise `items` is one line, "Order at Casamia",
  for the total. A requested payment has one line, "Payment for order 1043".
- `last_name` is the full name's last word, or `"-"` for one word (Paymob needs both).
- `special_reference` is the payment session id, unique per attempt.
- `expiration` is in seconds (**check in test mode**).

Answer used: `id` (intention id), `intention_order_id`, `client_secret`. The shopper goes to
`{base}/unifiedcheckout/?publicKey={public key}&clientSecret={client_secret}`
(**check in test mode**). Any other answer, a timeout (10 s) or no settings: `online_unavailable`.

### Refund

`POST {base}/api/acceptance/void_refund/refund`, `Authorization: Token {secret key}`, JSON
`{ "transaction_id": 123456, "amount_cents": 2554700 }` (**check in test mode**: the header or an
`auth_token` field). Answer used: `success`, `pending`, `id` (the refund transaction), and the
message when `success` is false, kept as the refund's `failure` (D32). A timeout (15 s) or a
connection cut after the request left is `pending`: Paymob may have made it, so it is not sent again,
and the refund's own notice, or the inquiry, settles it. Only a request that never left (no
connection) is `failed` at once.

The refund is written on the order as `pending` before Paymob is asked, and no lock is held while
Paymob answers. Paymob's number for the refund (`id`) is kept on it (`paymob_refund_id`, D32) as soon
as an answer gives one, `pending` answers included, and its notices are matched by it. "Try again"
empties it: the next try gets a number of its own.

The inquiry job asks about refunds still `pending` after 2 minutes, and looks for the refund's number
in Paymob's answer, or, without one, for one of the same amount on the same payment that is no other
refund's:

- made: `sent`; still working on it: it waits, however long;
- refused: `failed` with Paymob's reason, at once when it has this number, after an hour without one
  (it may be an earlier try);
- not in the answer, after an hour: Paymob's docs only promise that a refunded payment is marked
  `is_refunded` (**check in test mode**: that the answer lists refunds too). When the answer lists no
  refund of the payment but marks it, and no other refund was sent on it, it is `sent`. When Paymob had
  given it a number, or another refund explains the mark, it is `failed` and sends the team to Paymob's
  dashboard before trying again. Otherwise Paymob has no record of it: `failed`.

What the job hears counts only if nothing settled or retried the refund while it was asking.

### Inquiry

`POST {base}/api/auth/tokens` `{ "api_key": … }` → `token` (kept in memory for 50 minutes), then
`GET {base}/api/ecommerce/orders/{intention_order_id}` with `Authorization: Bearer {token}`
(**check in test mode**: the token as a header or a query value). Its transactions are handled as
notices (below, step 3), with the same idempotency key and the same checks of order, amount and
currency, but without an HMAC: the answer comes from Paymob over TLS to our request made with the
secret key (constitution II, 2.1.0). Nothing from the customer's browser is ever read as an
answer.

## The notice coming in: `POST /hooks/paymob`

Paymob's "transaction processed" callback: query `?hmac={hex}`, JSON body `{ "type":
"TRANSACTION", "obj": { … } }`. Bodies over 64 KB are refused (413). Steps, in this order:

1. **Verify**: HMAC-SHA512 with `PAYMOB_HMAC_SECRET` over the values of `obj`, joined with no
   separator, in this order: `amount_cents`, `created_at`, `currency`, `error_occured`,
   `has_parent_transaction`, `id`, `integration_id`, `is_3d_secure`, `is_auth`, `is_capture`,
   `is_refunded`, `is_standalone_payment`, `is_voided`, `order.id`, `owner`, `pending`,
   `source_data.pan`, `source_data.sub_type`, `source_data.type`, `success`; `true`/`false` for
   booleans. Lower-case hex, compared in constant time. Wrong, missing, or another `type`: 401,
   logged with the transaction id and nothing else (SC-002).
2. **Match**: the session is `obj.order.merchant_order_id`; accepted only when its `data.
   intention_order_id` equals `obj.order.id` (signed), `obj.amount_cents` equals the session's
   amount × 100 and `obj.currency` is `EGP`. Anything else: 200 (so Paymob stops), logged as
   `paymob_mismatch`, nothing changes.

   The signature leaves two things open: it does not cover `merchant_order_id`, and as the values
   are joined with no separator, digits can move from the end of `id` to the front of
   `integration_id`. The customer's browser gets the same signature for their own payment, on its way
   back from Paymob, so they could send it here again, changed. So a **paid** notice counts by itself
   only when its `integration_id` is one of `PAYMOB_INTEGRATION_IDS` and its reference is a session
   there is. For any other, the shop asks Paymob (the inquiry, by the signed `obj.order.id`) and
   handles Paymob's own answer about the same transaction (`id`, `amount_cents`, `currency`); not
   there: `paymob_mismatch`; Paymob out of reach: logged as `paymob_notice_failed`, nothing changes.
   A payment on an attempt gone since (its bag changed), or by a way switched off since, gets there
   too and is refunded or counted from Paymob's answer (from the fresh-eye review, 26 Dec 2026).
3. **Handle once**, keyed by `obj.id` (Medusa workflow idempotency, FR-011):

| Notice | Outcome |
|---|---|
| `success: true`, `pending: false`, not a refund, on a bag's attempt | Research R5: the order is placed paid; the hold is handed to the order |
| The same, on a bag already ordered (a late notice) | Research R4: the payment is recorded on that order; owed back is worked out (`contracts/money.md`) and the team told when above 0 |
| The same, on a requested payment's attempt | The request's collection is paid; the request is `paid`; emails (`contracts/emails.md`) |
| `success: false`, `pending: false` | The attempt failed: a bag's hold ends; nothing else |
| `pending: true` | Nothing yet; the inquiry job asks again (research R7) |
| A refund (`has_parent_transaction`, `is_refunded`, parent = a known transaction) | Made: the `order_refund` with its number turns `sent`, once; with none, one of the same payment and amount that has no number yet (one on its way first, then one given up on). A refund the order was not waiting for (given up on, or known by no refund of the order: made in Paymob's own dashboard, which is then written on it, `created_by` `paymob`) is `sent` too, logged (`paymob_refund_unexpected`), and the team is emailed "Check a refund". Refused: only the `pending` one with its number turns `failed` |

4. **Answer 200** once verified and matched, whatever the outcome (an error inside is logged and
   left to the inquiry job). Each step of recording a payment can be done again and does only what is
   missing, so one cut off half way (the database or the server stopping) is finished by Paymob's
   notice again or, for a requested payment, by the job and the customer's page, and still counts,
   and emails, once.

## The stand-in (`tools/paymob-stand-in`, research R13)

Answers the four calls above at the same paths, with the same shapes, and serves
`/unifiedcheckout/` as a plain test page: the amount, the method, "Pay", "Decline" and "Close".
"Pay" and "Decline" post a notice signed with the stand-in's `PAYMOB_HMAC_SECRET` to the
intention's `notification_url`, then send the browser to `redirection_url` (as Paymob does, with
its query values, which the storefront ignores). It also has `POST /__test/notice` to send a notice
again, late, or with a wrong HMAC, amount or order, for tests. A refund marks its payment
`is_refunded`, and a test can leave refunds out of the inquiry's answer (`inquiryRefunds: false`). It
keeps everything in memory and has no settings beyond its port and the HMAC secret.
