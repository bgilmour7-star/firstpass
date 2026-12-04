# Work tracking

The board: https://github.com/users/bgilmour7-star/projects/1

Status columns: **Later · Discovery · Design · Ready to build · Building · Review · Deployed · Parked**.
One ticket (a GitHub issue) per PR-sized chunk. `docs/build-plan.md` keeps the detail and checklists and links each ticket as `#n`.

## What moves a ticket

| Event | Status |
|---|---|
| New issue | the `**Suggested status:**` line in its body, else Later (label `roadmap` always means Later) |
| Comment `/status <name>` on the issue (owner only) | that status. Short is fine: `/status ready`, `/status design`, `/status parked, moved on to emails` |
| PR opened (not draft) or marked ready, with `Closes #n` | Review |
| Draft PR opened, or PR turned back to draft | Building |
| PR merged | Deployed |
| Issue closed / closed as not planned | Deployed / Parked |
| Issue reopened | Ready to build |
| Label `parked` added | Parked |

You can also drag cards on the board. The workflow only sets status on the events above, so a hand-made move stays until the next event for that ticket.

**Limit:** at most 2 tickets in Building. The workflow comments on the ticket when a third goes in.

## One-time setup

1. **Token.** GitHub → Settings → Developer settings → Personal access tokens → **Tokens (classic)** → Generate new token (classic). Note: `firstpass project board`. Expiration: 90 days. Scope: tick **`project`** only. Copy the token.
2. **Secret.** Repo `firstpass` → Settings → Secrets and variables → Actions → New repository secret. Name: `PROJECT_TOKEN`. Paste the token.
3. **Backfill.** Repo → Actions → *Project board* → Run workflow. It adds every open issue and sets each one's status from its suggested status (it never overwrites a status that is already set).
4. **Calendar reminder** for 5 days before the token expires. If it lapses, the workflow fails with a red X and the board stops updating. Make a new token and replace the secret.

## Status names

The workflow looks the statuses up by name, so they must match exactly, including the capital letters: Later, Discovery, Design, Ready to build, Building, Review, Deployed, Parked.
