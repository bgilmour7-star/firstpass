# Decision: The product speaks as "I", not "Claude"
Status: Accepted · 2026-12-12 (Brett)

## Context
Coach-facing copy said "Claude drafts it". Coaches don't need to know which tool drafts a drill, and it dates the product.

## Decision
- Anything a coach reads (Request a drill, Suggest a change, request status lines, emails to coaches) says "I", as the product's voice: "I’ll draft it by tomorrow morning, then it’s reviewed." Never "I watched" or any claim of doing what a person would do.
- Admin screens (Drill review, Requests, Feedback, Coaches) use neutral wording: "Waiting for the draft", "Drafting note", "Request a redraw". They don't speak as "I" and don't name Claude.
- Left alone on purpose: code comments, log lines, function names, the AI-assistant bot list and the analytics note that names Claude as a referrer, the skills under `.claude/`, and the instruction to run "work the diagram requests" in the First Pass project.
- New copy follows the same rule. `grep -rn Claude src` should only show the left-alone items above.

## Revisit when
A coach-facing feature needs to say who is speaking (a named person, a team coach).
