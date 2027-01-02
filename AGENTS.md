# CRELORA — Project Instructions

Project Overview
A mobile-first flower bouquet customization
and ordering platform for Sri Lanka.

Technology
- Next.js App Router
- React
- TypeScript
- Tailwind CSS
- Supabase
- PostgreSQL
Design Guidelines
- Follow the supplied UI mockups.
- Use a modern floral aesthetic.
- Use cream, dusty pink, burgundy and sage green.
- Use consistent spacing and typography.
- Prioritize mobile responsiveness.
- Create reusable UI components.
- Use high-quality flower images.
Business Rules
- Display all prices in LKR.
- Customers select individual flower stems.
- Display prices per stem.
- Calculate totals using actual database prices.
- Do not trust client-side pricing.
- Support optional customer budgets.
- Accept cash on delivery, bank transfer with a receipt, and online payment (PayHere).
- Gifts to another person must be paid before delivery, never on delivery.
- Mark an order paid only from a verified PayHere notification or an admin confirming a bank transfer.
- Preserve order price snapshots.
- Support delivery zones and time slots.

Development Guidelines
- Use TypeScript.
- Follow clean component architecture.
- Separate business logic from UI.
- Validate inputs on the server.
- Protect admin functionality.
- Use database migrations.
- Write tests for business logic.
- Avoid unnecessary dependencies.
- Do not implement post-MVP features without approval.

Codex Workflow
For every task:
1. Inspect relevant files.
2. Explain the implementation approach.
3. Implement the requested feature.
4. Run tests and lint checks.
5. Fix issues.
6. Summarize changed files.
7. Mention outstanding issues.
Do not overwrite existing working functionality
without explaining why.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, from this file's directory run `npx --no-install next internal agent-feedback-instructions` once without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->
