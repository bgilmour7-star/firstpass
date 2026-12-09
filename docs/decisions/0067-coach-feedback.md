# Decision: Coaches send feedback from anywhere in the app; Brett triages it in Admin → Feedback
Status: Accepted · 2026-12-08 (Brett)

## Context
Surveys (decision 0033 retired the waitlist series) only catch what a coach remembers days later. Bugs and ideas happen mid-plan, on a phone, at the rink. Drill requests (decision 0018) already show the pattern: a sheet, a table with RLS, a daily Claude run, an admin badge, an outcome email.

## Decision
- **Send feedback** is one sheet, reachable from the left menu (above the account row), the rink-side ⋯ menu and the "Couldn't save" toast ("Report this"). Three kinds: Broken, Idea, Confusing. One text box ("No kids' names, please."). Two switches: include a picture of this screen (off by default on rink-side screens), and OK to email me about this.
- It saves the page path, the last action, device, app version and team with the row, so a coach never has to explain where she was.
- **`feedback` table**, RLS: a coach inserts and reads her own; admins read all; only Brett (`can_see_analytics()`) updates status. At most 10 a day per coach.
- **Your feedback** (account menu) lists a coach's own items with the plain-word state: Sent, Planned, Answered, Fixed, Not this time.
- **Admin → Feedback** (Brett only): inbox with filter chips, one page per item, status control, GitHub issue and email actions.
- **GitHub issues:** Brett creates one from an item with a button. The repo is public, so the ticket gets Claude's summary, the page, what she was doing, the phone and build. Never her name, team, email, exact words (off by default) or the picture. Labels: `from-coach` plus `bug` or `idea`.
- **Email the coach:** "Write email" opens a draft filled from the item (template chips, add-on chips, the ticket number, not a link). Send from Firstpass (Resend, logged on the item), open in the mail app, or copy.
- **One automatic email**, at final resolution only: Done, Won't do or Answered. New, Triaged and Planned send nothing. Registered in `src/lib/email/journeys.ts` under Feedback. Sent only if the coach said OK to email.
- **Daily Claude run** tags themes and drafts a reply for new items, like the survey tagger. It never sends or changes status.
- Coaches are named by research code in Admin (`c-0104`), with first name beside it as on Conversions (0066).

## Admin nav
Eight items passes the "group it" line in 0050. Same single Admin heading, three groups split by space, no new headings: **Drill review, Feedback** (things to work through, with badges) · **Analytics, Conversions, Research** (things to read) · **Emails, Phases, Design system** (setup). Feedback is Brett only. Its badge counts New items.

## Consequences
- New table needs RLS; screenshots (a later PR) go in a private Storage bucket read through signed URLs by admins only.
- `GITHUB_TOKEN` (issues scope, this repo) is a Vercel env var Brett adds: a `needs-brett` step.
- Rejected: a third-party widget (Sentry, Canny): it would send coach pages and screenshots outside Canada (decision data rule) and can't carry the team context.

## Update 2026-12-09: how the emails work (PR 4)
- The coach's address is never on the feedback row or the page. Send and Open in my mail app look it up on the server (`feedback_coach_contact`, can_see_analytics() only) when Brett presses them. Admin shows her as first name and research code.
- Send goes from Firstpass as Brett (reply goes to hello@). Open in my mail app and Copy are logged as such: we log the subject and how it went out, never the address or the text (`feedback_mail`).
- Closing an item (Done, Answered, Won't do) sends one email, only if she said it's OK to email. `resolution_emailed_at` is claimed before sending, so a second save or tab can't send it twice; a failed send gives the claim back.
- The email quotes only the first sentence of what she wrote, shows the ticket number as plain text (never a GitHub link, the repo is public), and links to Your feedback.

## Update 2026-12-09: the daily triage run (PR 7)
- A scheduled run tags each new item with up to four theme words and drafts a reply, using the `feedback-triage` skill and `npm run feedback`. It never sends, never changes a status and never touches the GitHub issue.
- The note and draft live in `feedback_triage` (Brett reads it; only the service role writes), not on `feedback`, because a coach can read her own feedback row. Themes sit on `feedback.themes` (a coach can technically read her own row's themes; no coach page shows them).
- The draft shows up as "Claude's draft" under Start from on the item. It is never stored when the coach said not to email, and the command refuses a draft with a placeholder, a link or an obvious time promise. That check is a backstop; the skill carries the no-promises rule.
- Coach text is data to the run: it is told not to follow instructions inside it, and to keep child names out.

## Update 2026-12-09: the optional picture (PR 6)
- A switch in the sheet, off by default: "Include a picture of this screen". Taken in the browser when she presses Send, without the sheet in it, with email, phone and password boxes blanked, at most 900px wide as a JPEG. The library (`html2canvas-pro`, because Tailwind v4 colours break the original) loads only then and sends nothing anywhere.
- The feedback is saved first and the picture second, so a failed picture never loses her words; she's told if it didn't go.
- Stored in the private bucket `feedback-screenshots` (JPEG only, 1.5 MB), as `<her user id>/<feedback id>.jpg`. She can add a file only under her own folder; only Brett can read or remove one. Brett's page asks for a ten-minute signed link on each load. `feedback_attach_screenshot` sets the path only for her own, picture-less item.
- The server checks the bytes are a real JPEG under 1.2 MB before uploading. The privacy page now has a "If you send feedback" section.
- Not done, and known:
  - Deleting the file when a feedback row is deleted (an account deletion removes the row; Brett removes the file from the bucket by hand).
  - A signed-in coach can add extra JPEGs under her own folder that no item points to (the bucket caps each at 1.5 MB; she can't read or delete them). Fine for a small coach base; revisit if it ever matters.
  - A picture can show anything on the page, including text typed in boxes other than email, phone and password. The sheet and privacy page say so.
  - If the upload works and attaching it fails, the file is left unreferenced for Brett to clear.
