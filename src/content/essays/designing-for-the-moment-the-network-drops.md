---
title: "Designing for the moment the network drops."
standfirst: "An offline-first hotel front desk is mostly a sync problem wearing a UI costume. Notes from building HotelPulse for the check-in that happens at exactly the wrong time."
date: 2026-12-12
kicker: "Product · HotelPulse"
startHere: false
---

It is Friday evening and the reception desk has a queue. A walk-in guest wants a room. Someone is checking out. The housekeeper is asking which rooms are ready. And the network icon has just turned into a spinner.

In most Nigerian hotels, the fallback is a paper register. It works, until two shift records disagree, a cash payment lands in the wrong column, or the owner opens the spreadsheet on Monday and cannot reconcile the weekend.

**HotelPulse** is my attempt at the offline-first front desk for independent Nigerian hotels. Rooms, bookings, folios, cash shifts, housekeeping, guest messaging and payment links, usable when the network does not cooperate. The design rule I wrote on the first page of my notes was not “has an offline mode.” It was this: *the front desk should not slow down for a single second because the internet is missing.* That one sentence changed almost every technical decision after it.

## “Works offline” is the easy part

Plenty of apps work offline in the sense that the last loaded screen does not vanish when the connection drops. Real offline-first means something closer to the opposite of a degraded experience. On a signed-in device, every write is saved locally first and queued. Staff keep checking guests in, taking payments and marking rooms clean at full speed. A signed-in device unlocks with a PIN while offline. There is no save spinner to wait on, and no “connection lost, try again” dead end.

The app syncs on its own: at start, on reconnect, when the user comes back to the app, and every 20 seconds. Nobody at the front desk presses a sync button. Ideally they never think about sync at all, until the network returns and the mess has to be sorted out.

## A sync problem wearing a UI costume

Once you let people write offline, every device can hold a different version of the truth. Two phones can edit the same booking. A laptop can go offline for an hour and come back with a price change from before the rates were updated. A crash can happen halfway through sending a payment message. Reconnecting is not “upload the file.”

A few decisions do most of the work.

**The server validates every pushed record, per table, before anything else.** Every record pushed to `/api/sync/push` is checked against its table’s rules in `server/validate.mjs`. IDs are length- and character-checked, dates have to be real calendar dates, enums are closed sets, references to bookings, guests and rooms must exist, unknown fields are stripped, and only the owner can write the tax configuration. Invalid or denied operations are counted in the response and not stored.

**Money is stored in whole kobo and checked.** Ledger amounts must be positive integers between 1 and 1,000,000,000,000, on every charge and payment line. Floats and money do not share a database in a product that is supposed to make a cash shift trustworthy.

**Older writes lose, quietly and decisively.** A record whose `updatedAt` is equal to or older than the stored version comes back as `stale` and is not written. That is how a phone returning from an hour offline stops overwriting a newer price or a payment somebody already recorded. “Last writer wins by wall clock” is how money disappears.

**Never send a message twice.** Queued SMS and WhatsApp messages are dispatched by the server, not blindly by every reconnecting device. An in-memory guard stops two concurrent pushes of the same message from sending twice. A retried push can only dispatch again if the stored message is still `queued` at the same `updatedAt`. That last clause is crash recovery: a server that dies mid-send can pick the message back up without spamming the guest.

**Show the truth about sync state.** If three changes are waiting, the interface should say so instead of pretending everything is saved in the cloud. Optimistic UI is fine for a like button. At a front desk handling cash and room keys, optimism is a bug.

First-run setup got the same treatment. Claiming the owner account on a fresh install needs the setup code from `SETUP_TOKEN`, or a one-time code logged at first boot. It is compared using SHA-256 and a timing-safe comparison, rate limited to 10 attempts per IP per 10 minutes, and checked inside one synchronous transaction so two simultaneous setup requests can never both create an owner.

## What the tests cover

HotelPulse runs **105 unit and API tests**. They cover the rules, permissions, setup code, sync validation, Paystack verification, tax, calendars, WhatsApp, push, the activity log, daily summary, backup and restore, PIN reset and the 72-hour data-incident clock.

Around those sit three browser suites: full flows; recovery, which simulates a server power cut and an app restart and verifies exactly-once delivery; and a devices suite that emulates an iPad and a 320px Android phone under 4× CPU slowdown and slow 3G, with offline reload, touch-target and axe accessibility checks.

The honest caveat is that those devices were emulated. Not a real iPad, not an old Android phone, not Safari on cheap hardware. Emulation caught real problems, but a pilot hotel with a low-end desk phone and a bad MTN signal is the test that matters next.

## What I did not pretend to do

Offline-first is not the only promise a hotel front desk has to keep. The limits of the current build matter as much as the features.

- **Calendars are iCal only.** Per-room export and feed import work: blocks count as booked, and removing an event frees the room. But iCal carries blocked dates only, and OTAs refresh slowly. Real channel managers need connectivity partnerships and certification I have not built, so double bookings with OTAs remain possible. “Calendar sync” here does not mean “channel manager.” Double-booking detection inside HotelPulse is a separate, local guarantee.
- **Some integrations have never met the real provider.** Paystack links and webhooks are tested against a fake Paystack server. WhatsApp Cloud API payloads, SMS and web push follow the providers’ documentation and are tested against stand-ins, not sent with real keys. The webhook signature check, verification with Paystack and amount comparison before crediting a bill once are all built, and should still be exercised with test keys before real money moves.
- **One hotel, one database, one process.** HotelPulse is single-tenant on purpose: one SQLite database and one server process per hotel. There is no shared control plane, no hosted provisioning and no in-app sign-up. Rate limits live in memory, reset when the server restarts and are not shared across processes. That is fine for this shape of deployment and wrong for horizontal scaling.
- **Subscription billing is not built.** A pilot is billed by invoice or a Paystack page outside the app. Recurring billing before a hotel has used the thing for a month would be solving the wrong problem first.
- **The guest page is live only while it is open.** A guest at `/g/<token>` sees the room, dates, balance and chat without installing anything. Replies arrive while the page is open, checked every 10 seconds. Long chat histories are not paged yet. Tax arithmetic is tested, but whether a hotel should charge VAT on a service charge is a question for its accountant, not for my code.
- **The police e-manifest is a CSV stopgap.** I could not find a public format or API for the NTEM manifest. The CSV exports what a hotel needs to hand over. It is not an integration.
- **The incident clock is visible.** Nigeria’s data protection rules expect a breach to be assessed and reported within 72 hours. The app includes a data-incident record with that clock running, because a deadline only helps if the front desk can find it while it is panicking.

## The question no test suite answers

Building HotelPulse taught me the engineering. It has not yet taught me the go-to-market, and I have stopped pretending those are the same thing.

How does an independent hotel in Owerri or Aba actually decide to try new front-desk software? Not by reading a comparison page. Usually someone they trust mentions it: another hotelier, a supplier, an accountant, a staff member who used it somewhere else. I do not have survey data on this. I have a working hypothesis from building and talking to people: in this market the pilot is the marketing, and trust travels through relationships long before it travels through a funnel.

If that is right, it changes what the product needs first. Not a sign-up page and a card form, but a setup that can be done in an afternoon with the owner, a real reconciliation at the end of the first month, and a reference the next hotel can call. Pricing probably has to sit against the cash cycle of a small hotel rather than a neat monthly tier. I am still working this out, and [my notes on GTM research](/writing/what-i-mean-when-i-say-gtm-research/) are where I am writing it down.

Most software is sold on its best case: the fast demo, the clean dashboard, the happy path. Hotels do not live on the happy path. They live at 11pm with a guest at the desk, a power cut, a shift handover and a network that drops at the exact moment someone tries to pay. Designing for that moment is less glamorous than adding AI features. It is mostly asking “what happens if this fails halfway?” until the answers stop being scary.

I am looking for the first hotel pilots for HotelPulse: independent hotels that want to run a real front desk offline without losing the paper-and-WhatsApp way of working they already know. If you run one, or know someone who does, [message me](/#contact).
