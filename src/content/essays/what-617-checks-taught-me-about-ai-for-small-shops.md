---
title: "What 617 checks taught me about AI for small shops."
standfirst: "Trust is not a prompt you write. It is a lock in the interface, and a visible gap where the truth has not arrived yet."
date: 2026-12-18
kicker: "AI · Kindling"
startHere: false
---

The first time you show an AI draft box to a shop owner, it feels like magic. Type in a customer message — *“How much for 50 bags of rice?”* — and a warm, fluent reply appears in two seconds. The second time it feels like magic is usually right after it invents a price.

That gap is where **Kindling** lives. It is an AI workflow studio for small shops: a five-question bench picks one useful workflow to install this week, and the studio drafts customer replies, quotes, posts and review requests. I built it for businesses that do not have a marketing team, a content calendar or a lawyer on retainer. So the product has one job before anything else. It must not make things up.

Kindling’s test suite currently runs **416 unit checks in 10 files** and **201 browser checks in 7 suites**, 617 in total. People sometimes hear that number as a boast. I mean it more as a scar count. Here is what those checks taught me.

## The demo is easy. The send button is hard.

An AI model is very good at sounding finished. It is much worse at knowing what it does not know. Give it a customer message and a shop’s name, and it will happily write a friendly reply with a delivery promise, a small discount and a price it invented somewhere in the middle. The shop owner is busier than the model is confident. If that draft is one tap from being sent, it will eventually be sent.

The first version of my guardrail was a sentence in the prompt: do not invent facts, use `[CHECK: …]` wherever information is missing. That worked until it did not. A long customer message can talk a model round. A model can be distracted, or simply decide that a plausible price is better than an awkward blank. A guardrail only counts if the model cannot talk its way around it.

The lock could not live in the prompt. It had to live in the interface, in code that does not care how persuasive the model feels.

## How `[CHECK: …]` actually works

Every shop gets a **Shop facts** tab: hours, address, payment link, delivery terms, prices, booking and returns policy, review link, contact details, anything else they want the AI to know. Drafts draw from those facts. When a fact is missing, the draft shows a bracket like `[CHECK: price]`.

Then three rules do the real work:

1. **The brackets are listed under the draft.** The owner sees every gap in one place instead of hunting through the message for the part the AI guessed.
2. **Send stays locked until no bracket is left.** An unresolved `[CHECK: …]` is not a warning banner. It is a hard stop. The model cannot send around it and neither can I.
3. **Kindling never sends anything by itself.** When the draft is clean, the button opens WhatsApp (`wa.me`), SMS or email with the message prefilled, and the human presses send. For DMs there is no such link, so the draft is copy only.

That last rule is partly a guardrail and partly a limitation. It is slower than a fully automated bot. It also means nobody wakes up to find that an AI promised forty bags at last year’s price.

Under each draft there is also a **double-check list**. It flags amounts, times, links and promises (words like “free” or “refund”) that are not in the owner’s note or confirmed facts, plus phrasing that sounds like a template and messages that are too long for the channel. It is advice only. It compares the draft to the note it came from, so it stays quiet after a reload. The brackets are the lock. The list is there for the things code cannot lock.

## Facts go stale

A price list from six months ago is more dangerous than no price list at all. Write down an old price and the model will use it with total confidence and better grammar than the shop owner. So Kindling treats shop facts as perishable: **a fact older than 90 days is not used until the owner presses “Still true.”** The owner stays the source of truth, and the system makes that ownership visible instead of assuming it.

Two smaller rules matter more than they sound. Bank account numbers are masked before any AI sees them, so the product nudges shops towards a payment link instead of pasting an account number into a prompt. And the AI gets guidance from up to eight saved examples of the owner’s own edits. Only the latest three steer the draft, private details are masked, and the owner, not the model, decides what to forget.

## What 617 checks are for

The unit checks live in ten files. They exercise the rules above: facts, expiry, masking, templates, output checks, fallbacks, quota and billing edges, and the rest. The 201 browser checks run in seven suites and drive the real screens end to end. Provider calls fail over down a chain and finally to a template drafter that marks **every** missing fact with `[CHECK: …]`.

None of this is about proving Kindling is “production ready.” It is about being able to change a prompt, add a language or touch the send button without quietly breaking the promise that missing facts stay visible. When I tighten an instruction to stop a new hallucination, the 617 checks tell me whether I broke five older promises getting there. They are less a scoreboard than a brake pedal.

## The parts that are still soft

A wall of green checks can hide as much as it proves. Here is the rest of the picture.

- **The classifier is trained on synthetic data.** Kindling has a small model that guesses which shop facts a message needs. It was trained on synthetic examples, zero real customer messages, and it beats the old keyword rules on a hand-written test set. That is promising, not proven. It needs retraining on real, consented messages before anyone should trust its hints or the offline drafter.
- **Five languages, uneven quality.** Drafts can be written in English, Pidgin, Yoruba, Igbo or Hausa. AI is weaker in the Nigerian languages than in English, so anything other than English carries a reminder to have a speaker read the draft. Template drafts without an AI are English only. Pretending those languages are equally solved would be its own kind of hallucination.
- **The integrations have not met the real world.** Paystack billing exists in code and is optional, but the test suites use stand-ins for Paystack, Supabase and email. Real accounts have not been exercised from this repository.
- **Billing is not a business yet.** Subscriptions are built. They are not proven. Nobody has paid yet, and 617 checks cannot change that.

## The part the checks cannot do

Here is what I have been calling the GTM problem. I can keep adding features for months. The bottleneck is not code. It is finding one niche — salons, or food vendors, or a small agency that serves them — where real messages come in, where the owner consents to letting their edited examples teach the classifier, and where I can test billing in real naira.

For that shop owner, Kindling is not competing with a foundation model. It is competing with typing the reply themselves at 9pm after closing, or letting a cousin “handle the WhatsApp” and hoping for the best. The product only wins if the workflow is shorter than that. Five questions. One workflow. One reply out the door this week. That is the go-to-market as much as it is the onboarding.

The checks are how I make the trust claim testable. The limits are how I keep it honest. The niche is the next thing to earn.

Before Kindling, I thought trust in an AI product was a matter of accuracy. Get the model right and people will trust it. Now I think trust is structural. It lives in where the human sits, who owns the facts, what an expiry date does, whether a confident sentence can unlock the send button, and whether the empty gap is visible.

The tool should remove work without removing responsibility. If you run a shop like that, or you work with many of them, [I would like to hear from you](/#contact).
