# Golden Bowl: review and build plan

Reviewed: docs/ARCHITECTURE.md, CLAUDE.md, docs/DESIGN-SYSTEM.md, 2026-12-02.
Lens: the Matt Pocock skills map (grill, spec, tracer-bullet tickets, TDD, deep modules).

## Verdict

The docs are unusually far along. The core decision (a pure, tested `core/` behind two thin
transports, with Claude as a consumer over MCP rather than a dependency) is a textbook deep
module at a clean seam, and the trade-offs table in section 12 is already most of an ADR set.
This is not a wayfinder problem. It is a `/grill-with-docs` → `/to-spec` → `/to-tickets` →
`/implement` problem, with one background `/research` task and one early spike.

What the grill still has to settle is below. None of it is fog; all of it is the kind of thing
that is cheap to decide now and expensive to discover in milestone 3.

## Findings

### Schema and invariants

1. **The ledger cannot attribute a change to Claude.** Section 4 promises "a Claude-initiated
   change is attributable", but `pantry_adjustments` has `reason` (cooked, restocked, ...) and
   `note`, no actor. Add `source text not null` with values `ui | mcp | seed`.
2. **Offline queue and the ledger need an idempotency key.** Section 9 wants optimistic writes
   with a durable queue; section 12 says last-write-wins. A retried queue entry will
   double-withdraw. Give every adjustment a client-generated id, `unique`, and make the queue
   carry deltas only. Absolute `qty` sets (which `pantry_adjust` allows) do not replay safely;
   either drop them from the queue path or convert to a delta at enqueue time.
3. **Invariant 6 and the MCP write tools disagree.** "Withdrawal is confirmed, never silent",
   yet `pantry_adjust` over MCP writes directly. Claude confirming in chat may be the intended
   confirmation. Decide, and write it down, because it changes whether MCP writes land as
   proposals or as facts.
4. **Invariant 7 has no test.** The qty write plus ledger row in one transaction lives in
   `services/`, which the docs say needs no tests. It is the one place a bug silently breaks
   trust in the numbers, which the docs call the fatal failure mode. Recommend a small
   integration suite for `services/` (pglite or a Neon branch) covering `pantry_adjust`,
   `recipe_save` upsert, and the withdrawal apply. Update CLAUDE.md invariant 1 wording if so.
5. **The restock rule is half-specified.** "Add only items this cook drew down that are now at
   or below par" says which items, not what quantity. Par minus qty? A fixed restock amount per
   item? Also decide where it lives: it is pure given a plan and stock, so it belongs in
   `core/withdraw.ts`, not in a service.
6. **`SESSION_SECRET` is missing.** A signed cookie needs a signing key. Only `APP_PASSPHRASE`
   and `MCP_TOKEN` are listed.
7. **Preview deploys get an empty database.** Branch-per-preview means seed on branch creation,
   or previews are useless. Decide and script it.

### Domain vocabulary (what CONTEXT.md should fix)

- `item` means a pantry item and a shopping list item.
- `reason` is a closed enum on the ledger and free text on the shopping list.
- `amount` on ingredients, `qty` on pantry and shopping list, for the same concept.
- `''` and `ct` are both "countable". Pick one canonical form and normalise the other.
- **Count-family conversion is underdefined.** Section 5 allows conversion "within a family",
  but clove ↔ head and slice ↔ loaf are not convertible without a guess, and rule 1 forbids
  guessing. Likely answer: count units convert only to themselves (plus `dozen`), and a
  pantry item may carry an owner-set `contains` factor (1 head = 10 cloves) that the plan uses
  and labels. This is the first grill question.
- **There is no cook session.** `cook_log` records completion only. A phone reload mid-braise
  needs the recipe, servings, step index, and timer targets. Name it, decide where it lives
  (localStorage is probably right), and it becomes a ticket instead of a surprise.
- **Baking in grams** reads like a rule but is written as a convention. A Zod refinement on
  `recipe_save` (category `baking` rejects volume units) makes it real.

### Build order

8. **Milestones are horizontal; tickets should be vertical.** Core → read UI → writes → MCP is
   a layer cake. The integration-heavy, least-familiar parts (Netlify Database, Drizzle in a
   function, cookie auth, Fraunces self-hosted) sit in milestone 2. Pull one tracer bullet
   forward: a single recipe, from Postgres, on the phone, behind the passphrase, deployed.
   Then widen.
9. **The phone connector question is scheduled late and flagged as early.** Section 8 says
   test it early; section 11 puts it in milestone 4. Run `/research` on it now (does the
   claude.ai custom connector accept a static bearer header, or only OAuth; does the MCP SDK's
   Streamable HTTP transport run stateless on Netlify Functions with JSON responses). The
   answer decides whether OAuth is a ticket. My current understanding, to be verified: the SDK
   supports a stateless mode and JSON responses, which is what a function needs; the claude.ai
   connector UI has historically wanted OAuth or no auth.
10. **The 45 prototype tests and the fixtures are in an artifact.** Exporting them is ticket
    zero, before any core code, because they are the spec for `core/`.

### Design system

Solid and specific. Contrast ratios are stated, the status rule is accessible by
construction, cook mode is correctly treated as a different problem. Two notes: subset the
Fraunces variable file (a full variable serif is several hundred KB on kitchen wifi), and the
`micro` register at 10.5px needs an explicit exemption list in cook mode so no field label
leaks in at that size.

### CLAUDE.md

Good shape for an agent: invariants are testable statements, layout is explicit, commands are
listed. Add a verification line (how to run one test, what green looks like) and reconcile
invariant 1 with finding 4 if you take it.

## Plan through the skills

### Phase 0: a repo
Create the repo, `git init`, move the three docs in (`CLAUDE.md` at root, the other two under
`docs/`), run `/setup-matt-pocock-skills` to pick the tracker (local `.scratch/<feature>/issues/`
is fine for one person).

### Phase 1: grill (one unbroken context window through to tickets)
`/grill-with-docs`. Convert section 12 into ADRs, build `CONTEXT.md` from the vocabulary list
above, and settle:

1. Count-unit conversion: identity only, plus an owner-set contains factor?
2. Ledger `source` column and whether MCP writes are facts or proposals.
3. Idempotency key and deltas-only on the offline queue.
4. Restock quantity rule, and that it lives in `core/`.
5. Cook session: what is persisted, where.
6. Baking in grams: validation or convention.
7. Services integration tests: yes or no.
8. Preview database seeding.
9. Slug rename: forbidden, or allowed with redirect.
10. Untracked ingredients in the withdrawal plan: offer to link, or skip.

Kick off `/research` on the phone connector question in the background at the start of this
phase so the answer is in by `/to-spec`. No prototype detour is needed: the unit and
withdrawal logic was already prototyped and has 45 tests.

### Phase 2: `/to-spec` then `/to-tickets`
Tracer bullets, blockers first. Suggested set:

| # | Ticket | Blocked by |
| --- | --- | --- |
| T0 | Repo scaffold: Vite, React, TS, Netlify functions, Drizzle, Vitest, docs in place | |
| T1 | Export prototype: fixtures JSON plus the 45 cases as a Vitest spec skeleton | |
| T2 | `core/units.ts` and `core/scaling.ts`, ported tests green | T1 |
| T3 | `core/pantry.ts` and `core/withdraw.ts`, including the restock rule | T2 |
| T4 | Drizzle schema, migrations, seed script, with `source` and idempotency key | T1 |
| T5 | Tracer bullet: one recipe from Postgres on the phone behind the passphrase, deployed | T0, T4 |
| T6 | Recipe library and detail with scaling and pantry status | T5, T2, T3 |
| T7 | Pantry list and adjust, ledger transaction, services integration test | T5, T4 |
| T8 | Cook mode: wake lock, timers, keyboard path, persisted cook session | T6 |
| T9 | Withdrawal confirmation sheet and shopping list | T8, T7, T3 |
| T10 | MCP read tools, stateless Streamable HTTP, verified from Claude Code | T5 |
| T11 | Spike: phone connector auth, ends in an ADR | T10, research |
| T12 | MCP write tools | T10, T7 |
| T13 | Offline shell and a pure queue reducer in `core/` with tests | T7, T9 |
| T14 | Adjustment history view and undo | T7 |

### Phase 3: `/implement` per ticket
`/clear` between tickets. Each ticket drives `/tdd` internally and ends in `/code-review`.
Reach for `/wizard` at T5 for the Netlify, Neon, and environment-variable setup, which only
Andy can click through.
