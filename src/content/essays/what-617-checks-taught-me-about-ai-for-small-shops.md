---
title: "What 617 checks taught me about AI for small shops."
standfirst: "Trust is not a prompt you write. It is a lock in the interface — and the discipline of leaving a visible gap where the truth hasn’t arrived yet."
date: 2026-12-18
kicker: "AI · Kindling"
startHere: false
---

The first time you show an AI draft box to a shop owner, the demo feels like magic. Type in a customer message — *“How much for 50 bags of rice?”* — and a fluent reply appears in seconds. The second time it feels like magic is usually right after it invents a price.

That is the gap **Kindling** lives in. It is an AI workflow studio for small shops: a five-question bench picks one useful workflow to install this week, and the studio drafts customer replies, quotes, posts and review requests. I built it for businesses that do not have a marketing team, a content calendar or a lawyer on retainer. Which means the product has one job before anything else: it must not make things up.

Kindling’s test suite currently runs **416 unit checks in 10 files** and **201 browser checks in 7 suites** — 617 in total. People sometimes hear that number as a boast. I mean it more as a scar count. Here is what those checks taught me.

## The demo is easy. The send button is hard

An AI model is very good at sounding finished. It is much less good at knowing what it does not know. Give it a customer message and a shop’s name, and it will happily write a warm, persuasive reply including a delivery promise, a discount and a price it made up. The shop owner is busier than the model is confident. If the invented draft is one tap from being sent, it will eventually be sent.

So the first version of the guardrail was a sentence in the prompt: do not invent facts; use `[CHECK: …]` where information is missing. That helped, until it didn’t. Models can be talked around, distracted, or simply persuaded by a long customer message that a plausible price is fine. **A guardrail is only useful if the model cannot talk its way around it.** The lock could not live in the prompt. It had to live in the interface, in code that does not care how persuasive the model feels.

## How `[CHECK: …]` works

Every shop can fill a **Shop facts** tab: hours, address, payment link, delivery terms, prices, booking and returns policy, review link, contact details and any custom facts. Drafts draw on those facts instead of leaving a gap. Missing facts appear as a visible bracket, like `[CHECK: price]`.

Then three rules do the hard work:

1. **The brackets are listed under the draft.** The owner can see every gap in one place, not hunt through the text.
2. **The send button stays locked until no bracket is left.** An unresolved `[CHECK: …]` is not a warning; it is a hard stop. The model cannot send around it, and neither can I.
3. **Kindling never sends anything itself.** Once the draft is clean, the button opens WhatsApp (`wa.me`), SMS or email with the message prefilled, and the human presses send. For DMs there is no such link, so the draft is copy-only.

That last choice is partly a guardrail and partly a limit. It is slower than a fully automated bot. It also means a shop owner never wakes up to discover an AI promised forty bags at last year’s price.

Alongside the lock there is a **double-check list** under each draft. It flags amounts, times, links and promises — words like “free” or “refund” — that are not in the owner’s note or confirmed facts, plus template-sounding phrasing and messages too long for the channel. It is advice only, and it compares the draft to the note it came from, so it stays quiet after a reload. The brackets remain the lock; the list is there to help with the things code can’t lock.

## Facts have an expiry date

A shop’s price list from six months ago is more dangerous than a missing price list. Write down an old price and the model will use it with total confidence. So Kindling treats shop facts as perishable: **a fact older than 90 days is not used until the owner presses “Still true.”** The owner stays the source of truth, and the system makes that ownership visible instead of assuming it.

Two smaller rules matter more than they sound. Bank account numbers are masked before any AI sees them, so the product directs shops to use a payment link instead of pasting an account number into a prompt. And the AI gets guidance from up to eight saved examples of the owner’s own edits; only the latest three steer the draft, private details are masked, and the owner — not the model — can forget them.

## What 617 checks are actually for

The unit checks live in ten files. They exercise the rules above: facts, expiry, masking, templates, output checks, fallbacks, quota and billing edges, and more. The 201 browser checks run in seven suites and drive the real screens end to end. Provider calls fail over down a chain and finally to a template drafter that marks **every** missing fact with `[CHECK: …]`.

None of that is about proving that Kindling is “production ready.” It is about being able to change a prompt, add a language or touch the send button without quietly breaking the promise that missing facts stay visible. When I tighten an instruction to stop a new hallucination, the 617 checks tell me whether I broke five older promises to get there. They are less a scoreboard than a brake pedal.

## What is still soft, honestly

A test suite full of green checks can hide as much as it proves. Here is the rest of the picture.

- **The classifier is trained on synthetic data.** Kindling includes a small model that guesses which shop facts a message needs. It was trained on synthetic examples, zero real customer messages, and beats the old keyword rules on a hand-written test set. That is promising, not proven. It needs retraining on real, consented messages before anyone should trust its hints or the offline drafter.
- **Five languages, uneven quality.** Drafts can be written in English, Pidgin, Yoruba, Igbo or Hausa. AI is weaker in the Nigerian languages than in English, so anything other than English carries a reminder to have a speaker read the draft. Template drafts without an AI are English only. Pretending those languages are equally solved would be its own kind of hallucination.
- **The integrations have not met the real world.** Paystack billing exists in code and is optional, but the test suites use stand-ins for Paystack, Supabase and email. Real accounts have not been exercised from this repository.
- **Billing is not a business yet.** Subscriptions are built; they are not proven. No one has paid yet, and 617 checks cannot change that.

That is what the checks have really taught me: the tests are how you make a trust claim testable, and the limits are how you keep it honest.

## Trust is the shape of the workflow

Before Kindling, I thought trust in an AI product was a matter of accuracy. Get the model right, and people will trust it. Now I think trust is structural. It lives in where the human sits, who owns the facts, what an expiration date does, whether the send button can be unlocked by a confident sentence, and whether the empty gap is visible.

For a small shop, the value is not “an AI that talks like a marketer.” It is a workflow that gets one reply out the door this week without making the owner look careless or dishonest to a customer. The tool should remove work without removing responsibility.

The next step for Kindling is not another feature. It is one niche — salons, or food vendors, or a small agency serving them — where real messages come in, consented examples are collected, the classifier is retrained and the billing is tested with real naira. If you run a shop like that, or work with many of them, [I would like to hear from you](https://www.linkedin.com/in/uzoukwumichael).
