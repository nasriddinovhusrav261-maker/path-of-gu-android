# Path of Gu — Battle Engine version registry

This registry separates historical prototypes, design documents, and code currently present in this repository. A version is not considered integrated merely because it was discussed or prototyped in an earlier workspace.

## Current repository implementation

| Version | Scope | Repository status |
|---|---|---|
| v0.1.0 | Battle state foundation, participant records, action-envelope validation, event recording, explicit battle completion | Superseded by v0.2.0 implementation on `battle-engine/integration` |\n| v0.2.0 | Participant operational status, explicit turn start/end, active participant validation, immutable lifecycle events | Implemented on `battle-engine/integration`; automated tests |\n| v0.3.0 | Declarative action target policies and requirements; invalid/ready evaluation; explicit success/failure resolution events | Implemented on `battle-engine/integration`; automated tests |
| v0.4.0 | Resource balance validation, reservations, one-time commit, release without spending | Implemented on `battle-engine/integration`; CI verification pending |

The v0.1.0 module intentionally does **not** calculate damage, costs, Gu effects, initiative, AI, or database persistence. It does not invent health, soul, aperture, or monster statistics. It records action envelopes only; later versions will define and test their effects.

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
6. Treat initiative and turn ordering as future work; v0.1 does not assume an order.
7. Import or port old prototypes only after their source files and behavior are inspected.
8. Promote changes from this integration branch to `main` only after review and tests.

## Next implementation stages

- v0.2: explicit battle participants and state transitions beyond the v0.1 foundation.
- v0.4.0: resource reservations and settlement; no balance values or Gu costs are prescribed.
- Later stages: integrate and reconcile audited legacy prototypes.
- v2.x: implement the approved unified design in dependency order, with v2.0.9 initiative design before turn-order implementation.
