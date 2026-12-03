# 0062 · Association page books a call

Date: 2026-12-03 · Decided by: Brett (gave the booking link and asked for the PR). Senior PMM review of the public site.

## Decision
- **The `/associations` page leads with "Book a call with Brett"**, a Google Calendar appointment page
  (`src/lib/site/booking.ts`), beside the existing email form (decision 0033) for people who'd rather write.
  The form's confirmation also offers the link, so there's no wait for Brett's reply.
- **Framed as the offer NMHA asked for** (a uniform first month for every team), not as a "demo". Association
  directors are volunteers and a call about their own teams reads as help, not a pitch.
- **Not on the home page.** Coaches have one action there, "Plan your first practice". A second, competing CTA is
  what decision 0019 removed from the header.
- Anything that says "Talk to Brett" still scrolls to the same section (`#talk`), now holding both cards.

## Not done (and why)
- **Click tracking.** Counting taps on the booking link needs a new event name, which changes the `page_events`
  check constraint (a migration). Do it with the next analytics change. Until then, bookings show in the calendar.
- **Confirmation email.** Associations don't get one today (only Brett's alert), so there's nothing to add the link to.

## Revisit when
- Several associations book: ask the intake question in the calendar ("how many U5–U9 teams, what do coaches use today?")
  and compare it with the form rows on Admin → Leads.
