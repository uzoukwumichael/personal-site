---
title: "Designing for the moment the network drops."
standfirst: "An offline-first hotel front desk is a sync problem wearing a UI costume. Notes from building HotelPulse for the check-in that happens at exactly the wrong time."
date: 2026-12-12
kicker: "Product · HotelPulse"
startHere: false
---

It is Friday evening and the reception desk has a queue. A walk-in guest is asking for a room, someone is checking out, the housekeeper wants to know which rooms are ready, and the network icon has just turned into a spinner. In most Nigerian hotels, the fallback is a paper register. It works, until two shift records disagree, a cash payment is written in the wrong column, or the owner opens the spreadsheet on Monday and cannot reconcile the weekend.

**HotelPulse** is my attempt at the offline-first front desk for independent Nigerian hotels. Rooms, bookings, folios, cash shifts, housekeeping, guest messaging and payment links — the whole front desk, usable when the network does not cooperate. The design criterion is not “has an offline mode.” It is: *the front desk should not slow down for a single second because the internet is missing.*

That distinction changes almost every technical decision downstream.

## “Works offline” is the easy part

Plenty of apps “work offline” in the sense that the last loaded screen does not disappear when the connection drops. Real offline-first means the opposite of a degraded experience: on a signed-in device, every write is saved locally first and queued. Staff keep checking guests in, taking payments and marking rooms clean at full speed. A signed-in device unlocks with a PIN while offline. There is no “save” spinner to wait on and no “connection lost, try again” dead end.

The app syncs on its own: at start, on reconnect, when the user returns to the app, and every 20 seconds. The front desk does not press a sync button. Ideally, it never thinks about sync at all — until the network returns and the mess has to be sorted out.

## A sync problem wearing a UI costume

The moment you let people write offline, every device can hold a different version of the truth. Two phones can edit the same booking. One laptop can go offline for an hour and come back with a price change from before the rates were updated. A crash can happen halfway through sending a payment message. Reconnecting is not a simple matter of uploading a file.

A few decisions do most of the work.

**The server validates every pushed record, per table, before anything else.** Every record pushed to `/api/sync/push` is checked against its table’s rules in `server/validate.mjs`: IDs are length- and character-checked, dates must be real calendar dates, enums are closed sets, references to bookings, guests and rooms must exist, unknown fields are stripped, and only the owner may write the tax configuration. Invalid or denied operations are counted in the response and not stored.

**Money is stored in whole kobo and checked.** Ledger amounts must be positive integers between 1 and 1,000,000,000,000, on every charge and payment line. Naira amounts are not a rounding error waiting to happen. Floats and money do not share a database in a product that is supposed to keep a cash shift trustworthy.

**Older writes lose, quietly but decisively.** A record whose `updatedAt` is equal to or older than the stored version is returned as `stale` and not written. This is how an out-of-date phone returning from an hour offline stops overwriting a newer price or payment. “Last writer wins by wall clock” is how money disappears.

**Never send a message twice.** Queued SMS and WhatsApp messages are dispatched by the server, not blindly by every reconnecting device. An in-memory guard stops two concurrent pushes of the same message from sending twice, and a retried push can only dispatch again if the stored message is still `queued` at the same `updatedAt`. That last clause is crash recovery: a server that dies mid-send can pick the message back up without spamming the guest.

**Show the truth about sync state.** If three changes are waiting, the interface should say so instead of pretending everything is saved in the cloud. Optimistic UI is fine for a “like” button. At a front desk handling cash and room keys, optimism is a bug.

First-run setup got the same treatment. Claiming the owner account on a fresh install requires the setup code from `SETUP_TOKEN` (or a one-time code logged at first boot). It is compared using SHA-256 and a timing-safe comparison, rate limited to 10 attempts per IP per 10 minutes, and checked inside one synchronous transaction so two simultaneous setup requests can never both create an owner.

## What the tests cover

HotelPulse currently runs **105 unit and API tests**. They cover the rules, permissions, setup code, sync validation, Paystack verification, tax, calendars, WhatsApp, push, the activity log, daily summary, backup and restore, PIN reset and the 72-hour data-incident clock.

Around those sit three browser suites: full flows; recovery, which simulates a server power cut, an app restart and verifies exactly-once delivery; and a devices suite that emulates an iPad and a 320px Android phone under 4× CPU slowdown and slow 3G, with offline reload, touch-target and axe accessibility checks.

And here is the honest caveat: those devices were emulated. They were not a real iPad, an old Android phone or Safari on low-end hardware. Emulation caught real problems, but a pilot hotel with a cheap desk phone and a bad MTN signal is the test that matters next.

## What I deliberately did not pretend to do

Offline-first is not the only promise a hotel front desk has to keep. The limits of the current build matter just as much as the features.

- **Calendars are iCal only.** Per-room export and feed import work: blocks count as booked, and removing an event frees the room. But iCal carries blocked dates only, and OTAs refresh slowly. Real channel managers require connectivity partnerships and certification I have not built. So double bookings with OTAs remain possible. Use a third-party channel manager later; do not read “calendar sync” as “channel manager.” Double-booking detection inside HotelPulse is a separate, local guarantee.
- **Some integrations have never met the real provider.** Paystack links and webhooks are tested against a fake Paystack server. WhatsApp Cloud API payloads, SMS and web push follow the providers’ documentation and are tested against stand-ins, not sent with real keys. The webhook signature check, verification with Paystack and amount comparison before crediting a bill once are all built — and should still be exercised with test keys before real money moves.
- **One hotel, one database, one process.** HotelPulse is deliberately single-tenant: one SQLite database and one server process per hotel. There is no shared control plane, no hosted provisioning and no in-app sign-up. Rate limits live in memory, reset when the server restarts and are not shared across processes. That is acceptable for this shape of deployment and wrong for horizontal scaling.
- **Subscription billing is not built.** A pilot is billed by invoice or a Paystack page outside the app. Building recurring billing before a hotel has used the thing for a month would be solving the wrong problem first.
- **The guest page is live only while it is open.** A guest at `/g/<token>` sees the room, dates, balance and chat without installing anything; replies arrive while the page is open, checked every 10 seconds. Long chat histories are not paged yet. Tax arithmetic is tested, but whether a hotel should charge VAT on a service charge is a question for its accountant, not for my code.
- **The police e-manifest is a CSV stopgap.** I could not find a public format or API for the NTEM manifest. The CSV exports what a hotel needs to hand over; it is not an integration.
- **The incident clock is visible.** Nigeria’s data protection rules expect a breach to be assessed and reported within 72 hours. The app includes a data-incident record with that clock, because a deadline only helps if the front desk can find it when it is panicking.

## Designing for failure is the product

Most software is sold on its best case: the fast demo, the clean dashboard, the happy path. Hotels do not live on the happy path. They live at 11pm with a guest at the desk, a power cut, a shift handover and a network that drops at the exact moment someone tries to pay.

Designing for that moment is less glamorous than adding AI features. It is mostly asking “what happens if this fails halfway?” until the answers stop being scary. The reward is a tool staff keep using when things go wrong — and a product promise you can actually keep.

I am looking for the first hotel pilots for HotelPulse: independent hotels that want to run a real front desk offline without losing the paper-and-WhatsApp way of working they already know. If you run one, or know someone who does, [message me on LinkedIn](https://www.linkedin.com/in/uzoukwumichael).
