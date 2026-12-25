# Path of Gu — Battle Engine version registry

This registry distinguishes historical prototypes, design records, and code present in this repository. A version is not considered integrated merely because it was discussed or prototyped elsewhere.

## Unified engine

Versions v0.1.0 through v0.22.0 are successive stages of one evolving engine on `battle-engine/integration`. They are not separate engines. The current implementation contains the accumulated work; earlier version labels remain as historical checkpoints.

| Version | Scope | Repository status |
|---|---|---|
| v0.1.0 | Battle-state foundation, participant records, action-envelope validation, event recording, explicit battle completion | Implemented; superseded by later accumulated versions |
| v0.2.0 | Operational status and explicitly selected participant turns | Implemented; automated tests |
| v0.3.0 | Declarative action target policies and requirements; eligibility evaluation; explicit outcome resolution | Implemented; automated tests |
| v0.4.0 | Resource validation, reservations, one-time commit, release without spending | Implemented; CI passed |
| v0.5.0 | Allowlisted declarative effects; full-batch validation; atomic application on successful resolution | Implemented; CI passed |
| v0.6.0 | Gu inventory IDs and read-only activation eligibility checks using ownership and available declared resources | Implemented; CI passed |
| v0.7.0 | Explicit Gu availability states; activation rejects temporarily unavailable Gu; explicit reactivation | Implemented; CI passed |
| v0.8.0 | Coordinate-based target distance and optional action-range enforcement using caller-supplied dimensions and maximum distance | Implemented; CI passed |
| v0.9.0 | Explicit participant movement, caller-supplied distance limits, optional field bounds, immutable position updates and movement events | Implemented; CI passed |
| v0.10.0 | Multi-point movement routes, total segment-distance checks, caller-supplied rectangular obstacles, route-blockage detection and immutable path application | Implemented; CI passed |
| v0.11.0 | Straight-line 2D line-of-sight evaluation against caller-supplied rectangular obstacles; optional action eligibility requirement | Implemented; CI passed |
| v0.12.0 | Deterministic initiative ordering from caller-supplied values; stable original participant order for ties | Implemented; CI passed |
| v0.13.0 | Round-based turn queue, explicit queued turn start/end, inactive participant skipping | Implemented; CI passed |
| v0.14.0 | Unified turn-owned evaluation for standard actions, movement, routes, Gu activation, and queued turn completion | Implemented; CI passed (53 tests and Android web-bundle build) |
| v0.15.0 | Participant item stacks, ownership/quantity checks, unified item-use eligibility, and explicit immutable item consumption | Implemented; CI passed |
| v0.16.0 | Validated item-effect application and item consumption in one immutable resolution operation | Implemented; CI passed (64 tests and Android web-bundle build) |
| v0.17.0 | Opaque participant status-instance IDs, validation, read-only apply/remove evaluation, and explicit immutable status application/removal with events | Implemented; CI passed (GitHub Actions push and pull-request checks; tests and Android web-bundle build) |
| v0.18.0 | Declarative apply/remove participant-status effects, sequential batch validation, and integration with action/item effect resolution | Implemented; CI passed (70 tests and Android web-bundle build) |
| v0.19.0 | Status-source metadata, validation, immutable cloning, and source-matched status removal in direct and declarative flows | Implemented; CI passed (74 tests and Android web-bundle build) |
| v0.20.0 | Unified read-only status lifecycle history, timestamped status events from direct/effect/action/item flows, and participant/status filters | Implemented; CI passed (77 tests and Android web-bundle build) |
| v0.21.0 | Optional status categories, category validation and cleanup, and category-filtered history | Implemented; CI passed (80 tests and Android web-bundle build) |
| v0.22.0 | Read-only active-status snapshots and category summaries, including `uncategorized` legacy statuses | Implemented; CI passed (82 tests and Android web-bundle build; push and PR checks) |
| v0.23.0 | Recursive cloning of nested battle-state data, participant metadata, environment, event payloads, and outcomes to preserve immutable transitions | Implemented; CI passed (push and PR checks; tests and Android web-bundle build) |

## v0.6.0 — Gu activation eligibility

- Participants may carry an optional `gu` inventory containing unique Gu IDs.
- `evaluateGuActivation` checks that the actor is active, owns the Gu, and has enough declared resources after active reservations.
- Evaluation is read-only: it neither reserves nor spends resources. The caller may use the returned costs with the reservation/commit flow.
- This version does not define Gu-specific numeric stats, activation formulas, cooldowns, effects, or automatic failure costs.

## v0.7.0 — Gu availability

- Each owned Gu may be marked `available` or `temporarily_unavailable`.
- Activation evaluation rejects a temporarily unavailable Gu.
- Availability changes are explicit immutable state updates recorded in the battle event log.
- Reactivation is an explicit transition back to `available`. No timer, cooldown length, or automatic recovery rule is assumed.

## v0.8.0 — Spatial target range

- Participants may carry optional numeric coordinates `x`, `y`, and `elevation`.
- `evaluateTargetRange` computes Euclidean distance across explicitly selected dimensions; default dimensions are `x` and `y`.
- Action definitions may include an optional `range` object with a caller-supplied `maxDistance` and optional `dimensions`. When supplied, the target must be within that range.
- Coordinates and range are abstract units. This version does not decide metres, tiles, map scale, movement cost, terrain, line of sight, cover, collision, or elevation penalties.
- Missing coordinates and malformed range definitions are rejected instead of silently guessed.

## v0.9.0 — Explicit participant movement

- `evaluateParticipantMovement` checks participant availability, explicit turn ownership, current and destination coordinates, caller-supplied maximum distance, and optional axis-aligned field bounds.
- `moveParticipant` applies a validated destination immutably and records the starting position, ending position, calculated distance, dimensions, and timestamp.
- The default movement dimensions are `x` and `y`; callers may explicitly include `elevation`.
- Coordinates and distances remain abstract units. No speed, movement cost, terrain effects, obstacles, pathfinding, or automatic turn consumption is defined.
- The movement API does not select whose turn begins or ends.

## v0.10.0 — Multi-point movement paths

- `evaluateMovementPath` checks a route made of one or more caller-supplied waypoints, beginning at the participant's current position.
- The route distance is the sum of its straight-line segments and is compared with a caller-supplied maximum distance.
- Optional obstacles are axis-aligned rectangles in the `x`/`y` plane. A route segment touching or crossing an obstacle is blocked; obstacle IDs are returned when supplied.
- Optional field bounds are checked for every waypoint. `moveParticipantAlongPath` applies only a ready route, updates the final position immutably, and records all waypoints in the event log.
- No grid, collision radius, terrain, pathfinding around obstacles, speed, movement cost, or automatic turn consumption is assumed. The caller supplies the route and any obstacle geometry.

## v0.11.0 — Line of sight

- `evaluateLineOfSight` checks the straight segment between two participants in the `x`/`y` plane against caller-supplied axis-aligned rectangular obstacles.
- A segment touching or crossing an obstacle is blocked; a clear segment returns `clear`.
- Action definitions may include `lineOfSight` to require a clear view before an action is eligible.
- Missing positions and malformed obstacle definitions are rejected. Elevation, obstacle height, transparency, partial cover, vision range, and visibility rules are not inferred.

## v0.12.0 — Initiative ordering

- `evaluateInitiativeOrder` accepts an explicit numeric initiative value for each active participant.
- Higher values sort first. Equal values retain the original participant order, giving deterministic tie handling without hidden bonuses or randomness.
- Incapacitated and withdrawn participants are excluded; unknown IDs, missing values, and non-finite values are rejected.
- Evaluation is read-only. It does not generate initiative values, start or advance turns, calculate speed, or define simultaneous actions. The caller selects the next participant through the existing explicit turn API.

## v0.23.0 — Deep-cloned immutable state data

- Added recursive cloning for plain structured data used by battle state.
- Battle creation isolates nested participant metadata and environment data from caller-owned input.
- Immutable transitions isolate nested event payloads and battle outcomes from prior state snapshots and caller-owned objects.
- This protects the engine's immutable-transition contract against accidental nested-reference sharing. The engine remains intended for plain JSON-like data; it does not add database persistence or combat formulas.

## v0.22.0 — Active status summaries

- Added `getParticipantStatuses(state, participantId)` to return copied records for currently active status instances, including optional category and source metadata.
- Added `summarizeParticipantStatuses(state, participantId)` to group active instances by category and count each group.
- Legacy statuses without category metadata are grouped under `uncategorized`.
- Both helpers are read-only and reject invalid participant references.
- No status duration, gameplay modifiers, stacking behavior, automatic expiration, or persistence is introduced.

## v0.21.0 — Status categories

- Added optional category metadata for status instances; legacy status IDs remain valid without categories.
- Supported categories: `gu_effect`, `injury`, `movement_restriction`, `protection`, and `other`.
- Direct status application and declarative status effects may assign a category.
- Removing a status also removes its category metadata; lifecycle history preserves the category recorded at application.
- `getParticipantStatusHistory` can filter by category.
- Categories are descriptive metadata only; they do not apply modifiers, durations, stacking rules, or automatic expiration.

## v0.20.0 — Status lifecycle history

- Added `getParticipantStatusHistory(state, filters)` to return a copied, read-only view of status application/removal events.
- History can be filtered by participant ID and/or status-instance ID.
- Direct status operations and declarative effects now create consistent lifecycle events with timestamps and source metadata.
- Successful battle-action and item-use resolution pass their explicit timestamp into status events.
- Invalid filters are rejected; returned records and nested source data are copies.
- No duration, automatic expiration, or gameplay modifiers are defined.

## v0.19.0 — Status source tracking

- Status instance IDs remain unchanged; participants may additionally carry `statusSources` records linking a status instance to a source type and source ID.
- Supported source types are `gu`, `item`, `battle_action`, `environment`, and `other`.
- Source metadata is validated against existing status instances, cloned immutably, and recorded in status-change events.
- Direct status removal and declarative removal can require an exact source match. Legacy statuses without source metadata remain removable by ID without a source constraint.
- This version does not define source gameplay effects, durations, or automatic expiration.

## v0.18.0 — Status effects in declarative resolution

- The effect allowlist now includes `apply_participant_status` and `remove_participant_status`.
- Each effect names an existing participant and a non-empty opaque status-instance ID.
- The complete batch is validated in order against a temporary status snapshot, so duplicate applications and removal of absent instances reject the entire batch before mutation.
- `applyBattleEffects`, successful battle-action resolution, and item-use resolution can now apply these status transitions atomically.
- This adds no duration, stacking policy beyond unique instance IDs, modifiers, damage, automatic expiration, or status meaning.

## v0.17.0 — Participant status-instance framework

- Participants may have an optional `statuses` array of unique, non-empty status-instance IDs; it defaults to an empty array.
- `evaluateStatusChange` checks whether an explicit `apply` or `remove` operation is valid without changing state.
- `applyParticipantStatus` and `removeParticipantStatus` perform explicit immutable updates and record corresponding events.
- IDs represent instance identity only. This version does not define status duration, stacking rules, gameplay modifiers, effects, automatic expiration, or status meanings.

## v0.16.0 — Item-use resolution

- `resolveBattleItemUse` validates ownership and quantity, validates the complete declared effect batch, applies only the existing allowlisted declarative effects, consumes the requested quantity, and records the resolution.
- The operation returns a new state. If validation fails, the original state remains unchanged and no item is consumed.
- An item definition may provide an explicit effects array; an empty array is allowed.
- This version does not invent item-specific values, effect formulas, item categories, cooldowns, or failure-consumption behavior. Evaluation remains read-only; resolution is a separate explicit call.

## v0.15.0 — Basic battle item inventory and use

- Participants may have an optional `items` array of unique item IDs with positive integer stack quantities.
- `evaluateItemUse` checks item ownership and requested quantity without changing inventory.
- The unified `item_use` turn action now delegates to that evaluator and remains restricted to the active participant by `evaluateTurnAction`.
- `consumeBattleItem` explicitly consumes a caller-confirmed quantity, removes empty stacks, returns a new state, and records an event. It requires the actor's active turn.
- Item effects, categories, equipment, cooldowns, price, weight, and automatic consumption timing are not defined. Evaluation alone never consumes an item; callers invoke consumption only after confirming the intended use.

## v0.14.0 — Unified turn-action evaluation

- `evaluateTurnAction` provides one entry point for turn-owned battle actions, movement, movement paths, Gu activation checks, and queued turn completion.
- Every dispatched action requires the participant to own the active turn; actions without an active turn or from another participant are rejected.
- The dispatcher delegates to existing evaluators and returns their result in a consistent wrapper. It does not spend resources, apply action effects, move participants, or end the turn by itself.
- Item use is explicitly rejected for now because the engine has no item inventory or consumption model. No item ownership or consumption behavior is invented.
- No damage formulas, turn action limits, action-point costs, or automatic action sequencing are introduced.

## v0.13.0 — Round-based turn queue

- `createTurnQueue` snapshots the active roster in the initiative order.
- `beginNextQueuedTurn` starts the next available participant; participants who become incapacitated or withdrawn before their turn are skipped.
- `endQueuedParticipantTurn` ends the active queued turn and marks that participant complete for the round.
- Once the roster has completed its turns, the next start begins a new round. The queue is separate from battle state and both are returned immutably.
- This does not define initiative-stat generation, speed, extra turns, reactions, simultaneous actions, or AI. Participants omitted from the initial active roster do not automatically join the queue later.

## Current effect-model boundaries

- Supported effects are `set_participant_field` for the `body`, `soul`, `aperture`, and `knowledge` records, and `set_environment_field` for environment data.
- Effect values are finite numbers, strings, booleans, or null. Effects are declarative data, not executable callbacks.
- The full effect batch is validated before application. Unsupported types, unknown participants, and malformed fields reject the batch without partial application.
- Only successful action outcomes apply supported effects; failed outcomes apply none.
- The engine still does not define damage, health formulas, Gu power formulas, status durations, numeric balance, initiative-stat generation, AI, or database persistence.

## Historical prototype lineage

The following entries describe work previously reported in project conversations. They are not claims that those historical artifacts have been imported into this repository.

| Version | Previously reported purpose | Evidence/status |
|---|---|---|
| v0.1–v0.6 | Early battle core and separate state, position, observation, and consequence prototypes | Historical reports; original artifacts not yet audited in this repository |
| v0.7 | Gu prototype | Historical report; not audited/imported |
| v0.8 | Enemy AI prototype | Historical report; not audited/imported |
| v0.9 | Simplified integrated battle prototype | Historical report; not audited/imported |
| v1.0 | Separate playable battle prototype | Historical report; not audited/imported |
| v1.1–v1.2 | Integration and expanded spatial work | Historical/design reports; exact source artifacts require audit |
| v1.3–v1.9 | Intermediate expansion stages | Exact scopes unverified; intentionally not invented |
| v2.0.1–v2.0.8 | Unified battle-state architecture, action handling, space, observation, body/soul/aperture, Gu, items, effects | Design specifications from project conversations; not implemented as a complete engine |
| v2.0.9 | Initiative, turn order, speed, prepared actions, interruptions, simultaneous events | Planned design stage; not implemented |

## Integration rules

1. Preserve the existing Android game, save data, and SQLite database.
2. Implement new battle modules separately before connecting them to the existing UI or database.
3. Do not assign final numeric combat statistics until the game design explicitly approves them.
4. Keep quality and rarity independent; keep mutation as a category or trait rather than a quality tier.
5. Keep body, soul, and aperture distinct. Soul is not a second health bar.
6. Turn selection can use the v0.13.0 queue built from caller-supplied initiative values.
7. Import or port old prototypes only after their source files and behavior are inspected.
8. Promote changes from this integration branch to `main` only after review and tests.
