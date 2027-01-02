# Path of Gu — UI screen blueprint

Status: approved direction, visual implementation in progress.
Scope: visual structure and navigation shells only. Game mechanics, economy, combat calculations, and SQLite schema are out of scope for this phase.

## Global navigation rules

- Every main navigation item opens its own full screen.
- Every subsection opens its own screen, not an inline paragraph or an unrelated popup.
- A detail view (for an item, Gu, NPC, location, recipe, or creature) is a further screen in the same navigation stack.
- Back returns to the exact previous screen and restores its UI state, including selected category and scroll position.
- The main navigation remains available as a clear way to switch top-level sections; the current section is visibly selected.
- No dead buttons, blank pages, or fake controls. Until mechanics exist, show a designed placeholder explaining what belongs there; do not imply the mechanic works.
- Screen layouts adapt to narrow Android displays and landscape orientation.
- UI work must not modify, migrate, replace, or delete the SQLite database or saved game data.

## Shared visual language

Base: dark jade, muted stone, parchment, and restrained antique-gold accents. Avoid making every section look identical. Each section receives its own accent color, emblem, header treatment, card layout, and content composition while keeping shared typography, spacing, navigation, and accessibility rules.

## Main screens and visual identities

| Screen | Visual direction | Main content areas |
|---|---|---|
| Home | Illustrated Eastern Valley panorama; location-first composition | Current place, character summary, resources, time/weather, nearby events, quick routes |
| Character | Personal dossier / parchment profile | Identity, origin, talent, body, soul, aperture, attributes |
| Cultivation | Aperture and primeval sea visual language; jade/green glow | Rank and stage, essence, methods, preparation, breakthrough, recovery |
| Gu Collection | Curated specimen archive with individual Gu silhouettes | Discovered Gu, owned Gu, lost Gu, discovery records |
| Gu Management | Aperture chamber / living specimen panels | Gu in aperture, active Gu, feeding, subjugation, refinement, combinations |
| Equipment | Armory and equipment-slot layout | Weapon, body, legs, belt, accessories, equipped items, item details |
| Encyclopedia | Illustrated field guide / archival book | Gu, creatures, materials, techniques, places, phenomena |
| Inventory | Compact explorer's pack and storage shelves | All items, consumables, materials, special items, storage |
| World Map | Full-width illustrated map with map controls | World overview, territories, settlements, points of interest, routes |
| Journal | Traveler's notebook and task ledger | Quests, contracts, events, journeys, discoveries, investigations |
| Battle | Tactical board; clear participant and action-log zones | Preparation, opponent, scouting, tactics, Gu use, combat history |
| Professions | Workshop / craft table | Professions, work, recipes and blueprints, materials, research |
| Clan | Clan register and estate overview | Members, family, territory, finances, governance, relations |
| NPCs | Living-world directory and character dossiers | Nearby people, known characters, relations, organizations, world events |
| Construction | Architectural plan table | Properties, buildings, projects, resources, workers |
| Chronicle | Historical archive and timeline | World history, timeline, personal history, archive |
| Settings | Minimal readable control room | Game, interface, sound, notifications, accessibility |
| Assistant | Scholar's desk / search index | Search, planning, world questions, game help |

## Subscreen hierarchy

- Character: Basic information; Soul; Aperture; Body; Appearance; Attributes.
  - Soul: state, attributes, development, history.
  - Aperture: state, primeval essence, walls, history.
  - Body: physical attributes, traits, transformations, history.
- Cultivation: Current state; Methods; Ranks and stages; Preparation; Breakthrough; Recovery.
  - Methods: available, current, effects and limits, learning.
  - Preparation: conditions, resources, body, soul, aperture.
  - Breakthrough: readiness, requirements, process, results, attempt history.
  - Recovery: essence, body, soul, recovery methods.
- Gu Collection: Known Gu; Discoveries; Collection records.
- Gu Management: Gu in aperture; Active Gu; Feeding; Subjugation; Refinement; Battle combinations.
  - Feeding: food, needs, schedule, history.
  - Subjugation: wild Gu, process, resistance, history.
  - Refinement: recipes, requirements, materials, process, history.
  - Battle combinations: saved combinations, creation, compatibility, testing.
- Equipment: Equipment slots; Weapon; Clothing; Accessories; Artifacts.
  - Weapon: right hand, left hand, properties, repair and improvement.
  - Clothing: upper, lower, defense, repair and improvement.
  - Accessories: amulets, rings, other accessories.
  - Artifacts: equipped artifacts, properties, activation, maintenance.
- Encyclopedia: Gu; Creatures; Materials; Techniques; Places; Phenomena.
- Inventory: All items; Consumables; Materials; Special items; Storage.
  - Materials: plants, minerals, creature components, crafting materials.
  - Consumables: medicine, food, essence recovery, other consumables.
  - Storage: personal storage, capacity, sorting, storage history.
- World Map: World overview; Territories; Settlements; Places and objects; Routes and travel.
- Journal: Quests; Contracts; Events; Journeys; Discoveries; Investigations.
- Battle: Preparation; Tactics; Gu use; Battle inventory; Battle history.
- Professions: Professions; Work; Recipes and blueprints; Materials; Research.
- Clan: Members; Family; Territory; Finances; Governance; Relations.
- NPCs: Surroundings; Acquaintances; Relations; Organizations; World events.
- Construction: Properties; Buildings; Projects; Resources; Workers.
- Chronicle: World history; Event timeline; Personal history; Archive.
- Settings: Game; Interface; Sound; Notifications; Accessibility.
- Assistant: Search; Planning; World questions; Game help.

## Implementation progress

- Added dedicated illustrated overview layouts for Character, Cultivation, and Inventory.
- Added three original SVG illustrations for those screens.
- Added a shared subsection-page header that inherits the active section's visual palette.
- Replaced sidebar-only navigation with a full-screen navigation grid for each section level.
- Added a tactile raised-jade / antique-gold button treatment and full-screen section layout.
- Added navigation-stack entries that preserve the previous page scroll position when returning.
- JavaScript syntax and static navigation wiring are checked in this commit; runtime rendering, Android build, and device layout still require verification.

## Screen design acceptance checklist

1. The screen has a clear title, short context line, and recognizable visual identity.
2. Its first viewport shows the most important information without forcing excessive scrolling.
3. Subsections are visually grouped and navigable with touch-sized controls.
4. Back navigation restores the previous screen and its local UI state.
5. Every visible control has a real navigation or interaction target.
6. Empty data states are designed and clearly labeled; no fabricated player-owned items or unlocked discoveries.
7. No mechanics are represented as working until connected and tested.
8. Layout is checked at phone portrait, phone landscape, and tablet widths.
9. No SQLite or save-data changes are part of the UI phase.
