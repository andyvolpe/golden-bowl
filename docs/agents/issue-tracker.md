# Issue tracker: Plane

Issues for this repo live in Plane, workspace `deskmate`, project **Golden Bowl**
(identifier `BOWL`, so tickets read `BOWL-12`). Reach it through the Plane MCP
connector in the session.

| Thing | Value |
| --- | --- |
| Workspace slug | `deskmate` |
| Project id | `87a7f7d5-9c02-4625-8924-b2673f2015f3` |
| States | Backlog (default), Todo, In Progress, Done, Cancelled |
| Features on | epics, work item types, views, pages |
| Features off | cycles, modules, intake |

## Conventions

- One work item per ticket. Title is imperative; the body is the ticket text from `/to-tickets`.
- A feature's spec lives in the repo at `docs/specs/<feature-slug>.md`. One work item of type
  Epic per feature carries a link to the spec, and each ticket of that feature has the epic as
  its `parent`. The Epic type id comes from `workitem_type resolve` with name `Epic`.
- Blocking edges are Plane `blocked_by` dependencies: `workitem_relation create` with
  `relation_type` `blocked_by`, on the blocked ticket, listing its blockers in `workitem_ids`.
- Triage state is a label (see `triage-labels.md`). Work state is Plane's own state field.
- Comments go on the work item with `workitem_comment create`.
- Work items are never deleted. Cancel, then archive.

## When a skill says "publish to the issue tracker"

`workitem create` in project Golden Bowl. For a ticket set from `/to-tickets`: create the epic
first, then each ticket with `parent` set to the epic, then the `blocked_by` relations. Report
every `BOWL-N` identifier back to the user.

## When a skill says "fetch the relevant ticket"

`workitem retrieve_by_identifier` with the `BOWL-N` the user gives. For "what is unblocked",
`workitem list` on the project with a PQL filter for open states, then `workitem_relation list`
on each candidate: a ticket is ready when every item it is `blocked_by` is Done.

## Wayfinding operations

Used by `/wayfinder`. The **map** is an Epic; its description holds Notes, Decisions-so-far,
and Fog. Each **child** is a work item with the epic as `parent` and the question in the body.

- **Type**: a label, one of `research`, `prototype`, `grilling`, `task` (create on first use).
- **Blocking**: `blocked_by` relations as above.
- **Frontier**: children in Backlog or Todo, unassigned, with every blocker Done; lowest number wins.
- **Claim**: assign to yourself and move to In Progress before any work.
- **Resolve**: comment headed `Answer`, move to Done, then append gist and link to the epic's
  Decisions-so-far.

## PRs as a request surface

Off. There is no GitHub remote for this repo.
