# Contract: the commands (US3, US8)

Each is `deploy/<name>.sh`, run from `deploy/` on the server, and a script of the backend image under it
(`medusa exec ./src/scripts/<name>.js`). On a developer's computer the script runs alone. They print plain words,
never a secret, and end with code 0 only when what was asked is done.

## `launch-check.sh`

One line for each point: `✓` done, `✗` stops the opening, `!` advised, `?` not checked, with where to fix it.

| Point | ✗ when | ! when |
|---|---|---|
| Seller's details | name, address, phone, email, register or tax is empty | |
| Showroom | the address is the starting words | |
| Pages | | a page was never saved ("still the draft") |
| WhatsApp, Instagram | no WhatsApp number | no Instagram account |
| Delivery fees | no governorate has one | some have none (named) |
| Pieces | none in the shop, or one the back office would not publish: no photo or price (named, first 10) | one without Arabic name or description, or photo description; a first photo saved as PNG, which WhatsApp may leave out of a shared link |
| Examples: pieces, looks, collections, reviews | any is in the shop | |
| Example photos | | a piece, category, fabric, collection or look that stays still shows one (named) |
| Trial orders | any order without a real payment, while search engines are kept out | the same once live keys are set or a live payment was made: nothing can be cleared then, and a cash order may be real |
| Homepage photos | | one is still a starting photo |
| Sale | | its last day has passed, or its words or the top bar's sale line are the starting ones |
| Emails | no email service, it refuses the shop's sign-in, or the sender is not at the shop's own domain | |
| Paying online | keys missing or test keys; Paymob refuses them | a method of the footer has no id |
| Photo address | it is an `r2.dev` address, a saved photo has another address, or the site does not show one | |
| Site address | the shop's or the back office's is an `sslip.io` or `localhost` name or a number, or does not open | |
| Backups | none in the last 26 hours | no watching address (`BACKUP_PING_URL`) |
| Measuring | | neither account is set |
| Team | | the Owner is the only account |
| Search engines | | still kept out ("the last step") |

Then "The shop is ready" or "N things stop the opening", and what only a person can confirm: the lawyer's list, the
alerts (T215), an email that reached another address, a real payment and its refund, the words, the photos, the logo.

`✗` or `?` anywhere → code 1. `?` is for an email service, Paymob or a backup bucket that does not answer.

## `clear-trial.sh`

1. Refuses when `SITE_INDEXABLE` is true, when the Paymob keys are live, or when an order holds a payment made with
   live keys.
2. Shows what goes and what stays, with counts, and the pieces, looks, collections and fabrics that go by name;
   pieces deleted in the back office before are listed apart.
3. Asks for the words `clear the trial`. Anything else ends it with nothing changed.
4. Makes a backup and checks it was saved; else ends.
5. Removes, in one transaction; counts again under it, and ends with nothing changed when they differ from what
   was shown.
6. Deletes the examples' own photo files, and clears the shop's copies. A file that could not be deleted is
   named; the rest is done. A photo the owner uploaded is never deleted, whatever showed it: no backup holds the files.

An example piece, fabric or collection is one at its web address that still shows one of its photos. One the owner
gave photos of their own stays, whatever its address. The shop is closed from step 5 until it is done, and opens
again whatever happens.

Running it again finds nothing and says so. Stock numbers stay as they are; pieces that were in a trial order are
named, to be counted again.

## `move-photos.sh <old address> <new address>`

Both must be https addresses without a last "/". The new one must answer for one of the saved photos first. Nothing is
changed when no photo of the shop has the old one. Changes every saved address that starts with the old one, in every
text and json column, in one transaction, and says how many in which table. Again: nothing to change. It makes a backup first.

## `person.sh copy` and `person.sh erase`

Both ask for the email, so that it is in no list of typed commands or running programs.

- **copy** writes `person-<day>-<time>.json` (mode 600) with everything of data-model.md "Erasing a person", under plain
  names. Everything is found by the email; a booking without an email is added when it has the mobile of the account,
  an order or another booking of theirs, and marked `foundByMobileOnly`. It asks for the file to be read before it is
  sent: the team's notes are in it. Stopped half-way, it leaves no file.
- **erase** refuses while an order is neither delivered nor cancelled, a return is not settled, a refund has not gone,
  money is still to pay, a payment may still arrive, or a confirmed consultation is to come; it looks again at the
  moment of erasing, when no payment can start. It shows what goes, what stays nameless and why, lists what was found
  by mobile apart and erases it only on "yes" (`and-by-mobile`), names orders with the same mobile and another email,
  and orders in someone else's account with this email, which both stay, and asks for the email to be typed again. A
  backup is not made: it would keep the person for 30 days; it says that the nightly ones do, until they are 30 days
  old.
- It is all or nothing, and ends by looking for the whole email in every table: taken out of what people wrote as
  `[erased]`; found anywhere else, nothing is erased, and it says where.
- The email of someone who works or once worked for the shop is not erased; their copy can be made.
- Unknown email, or less than a whole one: says that nothing is kept, code 1.

## `Caddyfile`

`OLD_SITE_HOST` (may be empty): every address of it goes for good (308) to the same one at `SITE_HOST`.
`OLD_BACKEND_HOST` (may be empty): answered as `BACKEND_HOST` is, `/app` excepted, which goes to the new one.
