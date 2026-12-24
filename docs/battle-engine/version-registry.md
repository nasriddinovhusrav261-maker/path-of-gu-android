# Path of Gu — Battle Engine version registry

This registry separates historical prototypes, design documents, and code currently present in this repository. A version is not considered integrated merely because it was discussed or prototyped in an earlier workspace.

## Unified engine and current repository implementation

Versions v0.1.0 through v0.6.0 are successive stages of one evolving battle engine on `battle-engine/integration`, not separate engines that the game must switch between. The latest engine contains the accumulated implementation; earlier version labels remain as history and checkpoints.

| Version | Scope | Repository status |
|---|---|---|
| v0.1.0 | Battle state foundation, participant records, action-envelope validation, event recording, explicit battle completion | Superseded by v0.2.0 implementation on `battle-engine/integration` |
| v0.2.0 | Participant operational status, explicit turn start/end, active participant validation, immutable lifecycle events | Implemented on `battle-engine/integration`; automated tests |
| v0.3.0 | Declarative action target policies and requirements; invalid/ready evaluation; explicit success/failure resolution events | Implemented on `battle-engine/integration`; automated tests |
| v0.4.0 | Resource balance validation, reservations, one-time commit, release without spending | Implemented on `battle-engine/integration`; CI passed |
| v0.5.0 | Allowlisted declarative effects for participant records and environment; whole-batch validation; successful resolution applies effects atomically | Implemented on `battle-engine/integration`; CI passed (21 tests and Android web bundle build) |\n| v0.6.0 | Gu inventory IDs and read-only activation eligibility checks, including ownership and available declared resources | Implemented on `battle-engine/integration`; CI passed (23 tests and Android web bundle build) |

| v0.7.0 | Explicit Gu availability states and reactivation; activation checks respect availability | Implemented on `battle-engine/integration`; CI pending |\n\n## Gu activation framework (v0.6.0)\n\n- Participants may carry an optional `gu` inventory containing unique Gu IDs.\n- `evaluateGuActivation` checks active actor status, Gu ownership, and declared activation costs against balances minus active reservations.\n- Evaluation is read-only: it neither reserves nor spends resources. The caller can pass returned costs to the existing reservation/commit flow after confirmation.\n- No Gu-specific numeric stats, activation formulas, cooldowns, effects, or automatic failure costs are invented.\n\n## Gu availability framework (v0.7.0)\n\n- Each owned Gu may be marked `available` or `temporarily_unavailable`.\n- Activation evaluation rejects a temporarily unavailable Gu.\n- Availability changes are explicit, immutable state updates recorded in the battle event log.\n- Reactivation is an explicit transition back to `available`; no timer, cooldown length, or automatic recovery rule is assumed.\n\n## Effect model boundaries

- Supported effects are `set_participant_field` for the existing `body`, `soul`, `aperture`, and `knowledge` records, and `set_environment_field` for environment data.
- Effect values are finite numbers, strings, booleans, or null. Effects cannot execute code or call arbitrary handlers.
- Every effect is validated before any effect is applied. Unsupported types, unknown participants, and malformed fields reject the entire batch.
- Only successful action outcomes apply effects. Failed outcomes apply none.
- This stage does not define damage, health, Gu formulas, status duration, numeric balance, initiative, AI, or database persistence.

## Historical prototype lineage

| Version | Previously recorded purpose | Evidence/status before this integration |
|---|---|---|
| v0.1–v0.6 | Early battle core and separate state, position, observation, and consequence prototypes | Historical prototype work reported in prior project conversations; original artifacts not yet audited in this repository |
| v0.7 | Gu prototype | Historical prototype reported; not yet audited/imported |
| v0.8 | Enemy AI prototype | Historical prototype reported; not yet audited/imported |
| v0.9 | Simplified integrated battle prototype | Historical prototype reported; not yet audited/imported |
| v1.0 | Separate playable battle prototype | Historical prototype reported; not yet audited/imported |
| v1.1–v1.2 | Integration and expanded spatial work | Historical/design work reported; exact source artifacts and test results require audit |
| v1.3–v1.9 | Intermediate expansion stages | Exact version-by-version scope is not verified; intentionally left unspecified rather than invented |
| v2.0.1–v2.0.8 | Unified battle-state architecture, action handling, space, observation, body/soul/aperture, Gu, items, effects | Design specifications recorded in project conversations; not yet implemented as a complete engine |
| v2.0.9 | Initiative, turn order, speed, prepared actions, interruptions, simultaneous events | Planned next design stage; not implemented |

## Integration rules

1. Preserve the existing Android game, save data, and SQLite database.
2. Implement new battle modules separately before connecting them to the existing UI or database.
3. Do not assign final numeric combat statistics until the game design explicitly approves them.
4. Keep quality and rarity independent; keep mutation as a category/trait rather than a quality tier.
5. Keep body, soul, and aperture distinct. Soul is not a second health bar.
6. Treat initiative and turn ordering as future work; current turn selection remains explicit.
7. Import or port old prototypes only after their source files and behavior are inspected.
8. Promote changes from this integration branch to `main` only after review and tests.
