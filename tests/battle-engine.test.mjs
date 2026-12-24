import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BATTLE_ENGINE_VERSION,
  evaluateItemUse,
  consumeBattleItem,
  evaluateStatusChange,
  getParticipantStatusHistory,
  getParticipantStatuses,
  summarizeParticipantStatuses,
  applyParticipantStatus,
  removeParticipantStatus,
  resolveBattleItemUse,
  evaluateTurnAction,
  createBattleState,
  validateBattleAction,
  recordBattleAction,
  finishBattle,
  evaluateInitiativeOrder,
  createTurnQueue,
  beginNextQueuedTurn,
  endQueuedParticipantTurn,
  beginParticipantTurn,
  endParticipantTurn,
  setParticipantOperationalStatus,
  evaluateBattleAction,
  resolveBattleAction,
  reserveActionCosts,
  commitActionCosts,
  releaseActionCosts,
  validateBattleEffects,
  applyBattleEffects,
  evaluateGuActivation,
  setGuAvailability,
  evaluateTargetRange,
  evaluateLineOfSight,
  evaluateParticipantMovement,
  moveParticipant,
  evaluateMovementPath,
  moveParticipantAlongPath
} from '../www/battle/engine.mjs';

const participants = [
  {
    id: 'player',
    name: 'Игрок',
    team: 'player',
    body: { condition: 'unspecified' },
    soul: { condition: 'unspecified' },
    aperture: { rank: 1, stage: 1 },
    position: { x: 0, y: 0, elevation: 0 },
    knowledge: { enemy: 'unknown' }
  },
  {
    id: 'enemy',
    name: 'Противник',
    team: 'enemy',
    position: { x: 3, y: 0, elevation: 0 }
  }
];

test('immutable battle transitions isolate nested event payloads and outcomes', () => {
  const actionPayload = { report: { details: { value: 'original' } } };
  const customMetadata = { nested: { label: 'source' } };
  const weather = { wind: { direction: 'east' } };
  const state = createBattleState({
    id: 'deep-copy-test',
    participants: [{ ...participants[0], customMetadata }, participants[1]],
    environment: { weather },
    createdAt: 1
  });

  state.participants[0].customMetadata.nested.label = 'changed in state';
  state.environment.weather.wind.direction = 'west';
  assert.equal(customMetadata.nested.label, 'source');
  assert.equal(weather.wind.direction, 'east');
  customMetadata.nested.label = 'changed in input';
  weather.wind.direction = 'north';
  assert.equal(state.participants[0].customMetadata.nested.label, 'changed in state');
  assert.equal(state.environment.weather.wind.direction, 'west');

  const recorded = recordBattleAction(state, {
    type: 'observe',
    actorId: 'player',
    payload: actionPayload
  }, 2);

  recorded.events[0].payload.report.details.value = 'changed in next state';
  assert.equal(actionPayload.report.details.value, 'original');
  assert.equal(state.events.length, 0);

  actionPayload.report.details.value = 'changed in input';
  assert.equal(recorded.events[0].payload.report.details.value, 'changed in next state');

  const finished = finishBattle(state, {
    type: 'victory',
    details: { witness: { name: 'observer' } }
  }, 3);
  finished.outcome.details.witness.name = 'changed';
  assert.equal(state.outcome, null);
});

test('creates a neutral battle state without inventing combat statistics', () => {
  const state = createBattleState({
    id: 'test-battle',
    participants,
    environment: { locationId: 'test-clearing' },
    createdAt: 100
  });

  assert.equal(BATTLE_ENGINE_VERSION, '0.23.0');
  assert.equal(state.status, 'active');
  assert.equal(state.phase, 'awaiting_action');
  assert.equal(state.turn, 1);
  assert.equal(state.activeParticipantId, null);
  assert.equal(state.events.length, 0);
  assert.equal(state.participants[0].aperture.rank, 1);
  assert.equal('health' in state.participants[0], false);
  assert.equal(state.outcome, null);
});

test('evaluates target range from explicit coordinates without inventing game scale', () => {
  const state = createBattleState({ id: 'range-test', participants });
  const within = evaluateTargetRange(state, 'player', 'enemy', { maxDistance: 3 });
  assert.equal(within.status, 'ready');
  assert.equal(within.distance, 3);
  assert.deepEqual(within.dimensions, ['x', 'y']);

  const outside = evaluateTargetRange(state, 'player', 'enemy', { maxDistance: 2.99 });
  assert.equal(outside.status, 'failed');
  assert.equal(outside.reason, 'target_out_of_range');

  const withElevation = evaluateTargetRange(
    state, 'player', 'enemy',
    { maxDistance: 5, dimensions: ['x', 'y', 'elevation'] }
  );
  assert.equal(withElevation.distance, 3);
  assert.equal(withElevation.status, 'ready');
});

test('rejects incomplete coordinates and malformed range definitions', () => {
  const noPosition = createBattleState({
    id: 'no-position',
    participants: [{ id: 'a', name: 'A', team: 'a' }, { id: 'b', name: 'B', team: 'b' }]
  });
  assert.equal(evaluateTargetRange(noPosition, 'a', 'b', { maxDistance: 5 }).reason, 'position_required');
  assert.equal(evaluateTargetRange(noPosition, 'a', 'b', { maxDistance: -1 }).reason, 'invalid_max_distance');
  assert.equal(evaluateTargetRange(noPosition, 'a', 'b', { maxDistance: 5, dimensions: ['x', 'x'] }).reason,
    'invalid_distance_dimensions');
  assert.equal(evaluateTargetRange(noPosition, 'a', 'missing', { maxDistance: 5 }).reason,
    'participant_not_in_battle');
});

test('action evaluation enforces an optional explicit target range', () => {
  const state = createBattleState({ id: 'action-range-test', participants });
  const inRange = evaluateBattleAction(
    state,
    { type: 'strike', actorId: 'player', targetId: 'enemy' },
    { targetPolicy: 'required', range: { maxDistance: 3 } }
  );
  assert.equal(inRange.status, 'ready');
  assert.equal(inRange.range.distance, 3);

  const outOfRange = evaluateBattleAction(
    state,
    { type: 'strike', actorId: 'player', targetId: 'enemy' },
    { targetPolicy: 'required', range: { maxDistance: 2 } }
  );
  assert.equal(outOfRange.status, 'failed');
  assert.equal(outOfRange.reason, 'target_out_of_range');
});

test('rejects malformed or ambiguous battle setup', () => {
  assert.throws(() => createBattleState({ id: '', participants }), /battle id/);
  assert.throws(() => createBattleState({ id: 'x', participants: [] }), /at least two/);
  assert.throws(() => createBattleState({
    id: 'x',
    participants: [participants[0], { ...participants[1], id: 'player' }]
  }), /unique/);
  assert.throws(() => createBattleState({
    id: 'x',
    participants: [participants[0], { ...participants[1], team: 'player' }]
  }), /at least two teams/);
});

test('validates action envelopes and rejects unknown actors', () => {
  const state = createBattleState({ id: 'test', participants });
  assert.deepEqual(
    validateBattleAction(state, { type: 'wait', actorId: 'player' }),
    { valid: true, reason: null }
  );
  assert.equal(
    validateBattleAction(state, { type: 'wait', actorId: 'missing' }).reason,
    'actor_not_in_battle'
  );
  assert.equal(
    validateBattleAction(state, { actorId: 'player' }).reason,
    'action_type_required'
  );
});

test('records actions immutably without applying unimplemented effects', () => {
  const state = createBattleState({ id: 'test', participants, createdAt: 10 });
  const next = recordBattleAction(
    state,
    { type: 'wait', actorId: 'player', payload: { note: 'test only' } },
    20
  );

  assert.equal(state.events.length, 0);
  assert.equal(next.events.length, 1);
  assert.equal(next.events[0].type, 'action_recorded');
  assert.equal(next.events[0].actorId, 'player');
  assert.equal(next.phase, 'action_recorded');
  assert.equal(next.updatedAt, 20);
  assert.equal(next.participants[0].aperture.rank, 1);
});

test('rejects action recording after battle completion', () => {
  const state = createBattleState({ id: 'test', participants });
  const finished = finishBattle(state, { type: 'retreat', by: 'player' }, 30);

  assert.equal(finished.status, 'completed');
  assert.equal(finished.outcome.type, 'retreat');
  assert.throws(
    () => recordBattleAction(finished, { type: 'wait', actorId: 'player' }),
    /battle_not_active/
  );
});

test('requires an explicit supported outcome', () => {
  const state = createBattleState({ id: 'test', participants });
  assert.throws(() => finishBattle(state, { type: 'unknown' }), /outcome.type/);
  assert.equal(finishBattle(state, { type: 'draw' }).status, 'completed');
});

test('starts and ends explicitly selected participant turns without initiative assumptions', () => {
  const state = createBattleState({ id: 'turn-test', participants, createdAt: 1 });
  const first = beginParticipantTurn(state, 'player', 2);
  assert.equal(first.turn, 1);
  assert.equal(first.activeParticipantId, 'player');
  assert.equal(first.events.at(-1).type, 'participant_turn_started');
  assert.equal(state.activeParticipantId, null);

  const ended = endParticipantTurn(first, 'player', 3);
  assert.equal(ended.activeParticipantId, null);
  assert.equal(ended.events.at(-1).type, 'participant_turn_ended');
  const second = beginParticipantTurn(ended, 'enemy', 4);
  assert.equal(second.turn, 2);
  assert.equal(second.activeParticipantId, 'enemy');
});

test('operational status blocks incapacitated and withdrawn participants', () => {
  const state = createBattleState({ id: 'status-test', participants });
  const disabled = setParticipantOperationalStatus(state, 'enemy', 'incapacitated', 5);
  assert.equal(disabled.participants[1].operationalStatus, 'incapacitated');
  assert.equal(
    validateBattleAction(disabled, { type: 'wait', actorId: 'enemy' }).reason,
    'actor_not_active'
  );
  assert.equal(state.participants[1].operationalStatus, 'active');

  const withdrawn = setParticipantOperationalStatus(disabled, 'enemy', 'withdrawn', 6);
  assert.equal(withdrawn.participants[1].operationalStatus, 'withdrawn');
});

test('prevents overlapping turns and ending another participant turn', () => {
  const state = createBattleState({ id: 'guard-test', participants });
  const active = beginParticipantTurn(state, 'player', 2);
  assert.throws(() => beginParticipantTurn(active, 'enemy', 3), /previous participant turn/);
  assert.throws(() => endParticipantTurn(active, 'enemy', 3), /does not own/);
});

test('evaluates target policies and declarative requirements', () => {
  const state = createBattleState({ id: 'evaluation-test', participants });
  const ready = evaluateBattleAction(
    state,
    { type: 'strike', actorId: 'player', targetId: 'enemy' },
    { type: 'strike', targetPolicy: 'required', requirements: ['actor_active', 'target_exists', 'target_active', 'target_is_opponent'] }
  );
  assert.equal(ready.status, 'ready');
  assert.equal(ready.checks.every(check => check.passed), true);

  assert.equal(
    evaluateBattleAction(state, { type: 'strike', actorId: 'player' }, { targetPolicy: 'required' }).reason,
    'target_required'
  );
  assert.equal(
    evaluateBattleAction(state, { type: 'wait', actorId: 'player', targetId: 'enemy' }, { targetPolicy: 'none' }).reason,
    'target_not_allowed'
  );
  assert.equal(
    evaluateBattleAction(state, { type: 'strike', actorId: 'player', targetId: 'player' }, { requirements: ['target_is_opponent'] }).reason,
    'requirement_failed:target_is_opponent'
  );
});

test('distinguishes invalid actions from ready actions', () => {
  const state = createBattleState({ id: 'invalid-test', participants });
  const result = evaluateBattleAction(
    state,
    { type: 'strike', actorId: 'player', targetId: 'missing' },
    { targetPolicy: 'required' }
  );
  assert.equal(result.status, 'invalid');
  assert.equal(result.reason, 'target_not_in_battle');
});

test('records explicit outcomes without inventing damage mechanics', () => {
  const state = createBattleState({ id: 'resolution-test', participants, createdAt: 1 });
  const action = { type: 'strike', actorId: 'player', targetId: 'enemy' };
  const success = resolveBattleAction(
    state,
    action,
    { status: 'success', effects: [] },
    { targetPolicy: 'required' },
    2
  );
  assert.equal(success.events[0].status, 'success');
  assert.deepEqual(success.events[0].effects, []);
  assert.equal(success.participants[1].health, undefined);
  assert.equal(state.events.length, 0);

  const failure = resolveBattleAction(
    state,
    action,
    { status: 'failure', reason: 'test outcome' },
    { targetPolicy: 'required' },
    3
  );
  assert.equal(failure.events[0].status, 'failure');
  assert.equal(failure.events[0].reason, 'test outcome');
  assert.throws(
    () => resolveBattleAction(state, action, { status: 'failure', effects: [{ type: 'damage' }] }, { targetPolicy: 'required' }),
    /failed actions cannot declare applied effects/
  );
  assert.throws(
    () => resolveBattleAction(state, action, { status: 'unknown' }, { targetPolicy: 'required' }),
    /must be success or failure/
  );
});

test('rejects unknown declarative requirements rather than silently accepting them', () => {
  const state = createBattleState({ id: 'requirement-test', participants });
  const result = evaluateBattleAction(
    state,
    { type: 'wait', actorId: 'player' },
    { requirements: ['invented_requirement'] }
  );
  assert.equal(result.status, 'invalid');
  assert.equal(result.reason, 'unknown_requirement');
});

test('reserves resources without subtracting balances and prevents over-reservation', () => {
  const resourceParticipants = [
    { ...participants[0], resources: { essence: 10, stones: 2 } },
    participants[1]
  ];
  const state = createBattleState({ id: 'reserve-test', participants: resourceParticipants });
  const reserved = reserveActionCosts(state, 'r1', 'player', { essence: 6 }, 2);
  assert.equal(reserved.participants[0].resources.essence, 10);
  assert.equal(reserved.reservations[0].status, 'reserved');
  assert.throws(
    () => reserveActionCosts(reserved, 'r2', 'player', { essence: 5 }, 3),
    /Insufficient resource/
  );
  assert.equal(state.reservations.length, 0);
});

test('commits reserved costs exactly once', () => {
  const state = createBattleState({
    id: 'commit-test',
    participants: [{ ...participants[0], resources: { essence: 10 } }, participants[1]]
  });
  const reserved = reserveActionCosts(state, 'r1', 'player', { essence: 4 }, 2);
  const committed = commitActionCosts(reserved, 'r1', 3);
  assert.equal(committed.participants[0].resources.essence, 6);
  assert.equal(committed.reservations[0].status, 'committed');
  assert.throws(() => commitActionCosts(committed, 'r1', 4), /not active/);
  assert.equal(state.participants[0].resources.essence, 10);
});

test('releases reservations without spending resources', () => {
  const state = createBattleState({
    id: 'release-test',
    participants: [{ ...participants[0], resources: { essence: 10 } }, participants[1]]
  });
  const reserved = reserveActionCosts(state, 'r1', 'player', { essence: 7 }, 2);
  const released = releaseActionCosts(reserved, 'r1', 'action_interrupted', 3);
  assert.equal(released.participants[0].resources.essence, 10);
  assert.equal(released.reservations[0].status, 'released');
  assert.equal(released.reservations[0].reason, 'action_interrupted');
});

test('validates resource balances and rejects negative or non-finite costs', () => {
  assert.throws(() => createBattleState({
    id: 'bad-resource',
    participants: [{ ...participants[0], resources: { essence: -1 } }, participants[1]]
  }), /resources/);
  const state = createBattleState({
    id: 'bad-cost',
    participants: [{ ...participants[0], resources: { essence: 10 } }, participants[1]]
  });
  assert.throws(() => reserveActionCosts(state, 'r1', 'player', { essence: -1 }), /non-negative/);
  assert.throws(() => reserveActionCosts(state, 'r1', 'player', { essence: Infinity }), /non-negative/);
});


test('validates and atomically applies declared participant and environment effects', () => {
  const state = createBattleState({ id: 'effects-test', participants, environment: { weather: 'clear' } });
  const effects = [
    { type: 'set_participant_field', participantId: 'player', section: 'body', field: 'condition', value: 'strained' },
    { type: 'set_participant_field', participantId: 'player', section: 'soul', field: 'clarity', value: 'unknown' },
    { type: 'set_environment_field', field: 'weather', value: 'rain' }
  ];
  assert.deepEqual(validateBattleEffects(state, effects), { valid: true, reason: null });
  const next = applyBattleEffects(state, effects);
  assert.equal(next.participants[0].body.condition, 'strained');
  assert.equal(next.participants[0].soul.clarity, 'unknown');
  assert.equal(next.environment.weather, 'rain');
  assert.equal(state.participants[0].body.condition, 'unspecified');
  assert.equal(state.environment.weather, 'clear');
});

test('rejects an invalid effect batch without partially applying earlier effects', () => {
  const state = createBattleState({ id: 'atomic-effects-test', participants });
  const effects = [
    { type: 'set_environment_field', field: 'weather', value: 'rain' },
    { type: 'damage', participantId: 'enemy', amount: 10 }
  ];
  assert.equal(validateBattleEffects(state, effects).reason, 'unsupported_effect');
  assert.throws(() => applyBattleEffects(state, effects), /unsupported_effect/);
  assert.equal(state.environment.weather, undefined);
});

test('successful action resolution applies supported effects; failure applies none', () => {
  const state = createBattleState({ id: 'resolve-effects-test', participants, createdAt: 1 });
  const action = { type: 'observe', actorId: 'player', targetId: 'enemy' };
  const success = resolveBattleAction(
    state, action,
    { status: 'success', effects: [{ type: 'set_participant_field', participantId: 'player', section: 'knowledge', field: 'enemy', value: 'observed' }] },
    { targetPolicy: 'required' }, 2
  );
  assert.equal(success.participants[0].knowledge.enemy, 'observed');
  assert.equal(success.events[0].effects.length, 1);
  assert.equal(state.participants[0].knowledge.enemy, 'unknown');

  const failure = resolveBattleAction(
    state, action,
    { status: 'failure', reason: 'not_observed' },
    { targetPolicy: 'required' }, 3
  );
  assert.equal(failure.participants[0].knowledge.enemy, 'unknown');
  assert.deepEqual(failure.events[0].effects, []);
});

test('rejects unsupported effect fields, sections, targets, and non-finite values', () => {
  const state = createBattleState({ id: 'bad-effects-test', participants });
  assert.equal(validateBattleEffects(state, [{ type: 'set_participant_field', participantId: 'player', section: 'health', field: 'value', value: 1 }]).reason, 'invalid_participant_section');
  assert.equal(validateBattleEffects(state, [{ type: 'set_participant_field', participantId: 'missing', section: 'body', field: 'value', value: 1 }]).reason, 'effect_participant_not_found');
  assert.equal(validateBattleEffects(state, [{ type: 'set_environment_field', field: 'bad-field', value: 1 }]).reason, 'invalid_effect_field');
  assert.equal(validateBattleEffects(state, [{ type: 'set_environment_field', field: 'weather', value: Infinity }]).reason, 'invalid_effect_value');
});

test('evaluates Gu activation using ownership and available resources without spending them', () => {
  const guParticipants = [
    { ...participants[0], gu: ['gu_test'], resources: { essence: 10 } },
    participants[1]
  ];
  const state = createBattleState({ id: 'gu-activation-test', participants: guParticipants });
  const definition = { id: 'gu_test', activationCosts: { essence: 4 } };
  const ready = evaluateGuActivation(state, { actorId: 'player', guId: 'gu_test' }, definition);
  assert.equal(ready.status, 'ready');
  assert.deepEqual(ready.costs, { essence: 4 });
  assert.equal(state.participants[0].resources.essence, 10);
  assert.equal(state.reservations.length, 0);

  const missing = evaluateGuActivation(state, { actorId: 'player', guId: 'not_owned' }, { id: 'not_owned' });
  assert.equal(missing.status, 'failed');
  assert.equal(missing.reason, 'requirement_failed:gu_owned');

  const reserved = reserveActionCosts(state, 'other-action', 'player', { essence: 8 }, 2);
  const unavailable = evaluateGuActivation(reserved, { actorId: 'player', guId: 'gu_test' }, definition);
  assert.equal(unavailable.status, 'failed');
  assert.equal(unavailable.reason, 'requirement_failed:resource_available:essence');
  assert.equal(reserved.participants[0].resources.essence, 10);
});

test('rejects malformed Gu activation definitions and invalid ownership data', () => {
  assert.throws(() => createBattleState({
    id: 'bad-gu-inventory',
    participants: [{ ...participants[0], gu: ['gu_a', 'gu_a'] }, participants[1]]
  }), /duplicate Gu ids/);
  const state = createBattleState({
    id: 'bad-gu-costs',
    participants: [{ ...participants[0], gu: ['gu_test'] }, participants[1]]
  });
  assert.equal(
    evaluateGuActivation(state, { actorId: 'player', guId: 'gu_test' }, { activationCosts: { essence: -1 } }).reason,
    'invalid_activation_costs'
  );
});

test('Gu availability blocks activation until explicitly restored', () => {
  const state = createBattleState({
    id: 'gu-availability-test',
    participants: [
      { ...participants[0], gu: ['gu_test'], resources: { essence: 10 } },
      participants[1]
    ]
  });
  const definition = { id: 'gu_test', activationCosts: { essence: 2 } };
  const unavailable = setGuAvailability(state, 'player', 'gu_test', 'temporarily_unavailable', 'awaiting_recovery', 2);
  assert.equal(unavailable.participants[0].guAvailability.gu_test, 'temporarily_unavailable');
  assert.equal(unavailable.events.at(-1).type, 'gu_availability_changed');
  assert.equal(evaluateGuActivation(unavailable, { actorId: 'player', guId: 'gu_test' }, definition).reason,
    'requirement_failed:gu_available');

  const restored = setGuAvailability(unavailable, 'player', 'gu_test', 'available', null, 3);
  assert.equal(evaluateGuActivation(restored, { actorId: 'player', guId: 'gu_test' }, definition).status, 'ready');
  assert.equal(state.participants[0].guAvailability.gu_test, undefined);
  assert.equal(unavailable.participants[0].guAvailability.gu_test, 'temporarily_unavailable');
});

test('Gu availability rejects unknown Gu ids and invalid statuses', () => {
  const state = createBattleState({
    id: 'bad-gu-availability',
    participants: [{ ...participants[0], gu: ['gu_test'] }, participants[1]]
  });
  assert.throws(() => setGuAvailability(state, 'player', 'missing', 'available'), /does not own/);
  assert.throws(() => setGuAvailability(state, 'player', 'gu_test', 'cooldown'), /must be available/);
});


test('evaluates participant movement using explicit distance limits and field bounds', () => {
  const state = createBattleState({ id: 'movement-test', participants });
  const ready = evaluateParticipantMovement(
    state, 'player', { x: 2, y: 1, elevation: 0 },
    { maxDistance: 3, bounds: {
      x: { min: -5, max: 5 },
      y: { min: -5, max: 5 }
    } }
  );
  assert.equal(ready.status, 'ready');
  assert.equal(ready.distance, Math.sqrt(5));
  assert.deepEqual(ready.startPosition, { x: 0, y: 0, elevation: 0 });
  assert.deepEqual(ready.endPosition, { x: 2, y: 1, elevation: 0 });

  const tooFar = evaluateParticipantMovement(
    state, 'player', { x: 4, y: 0 },
    { maxDistance: 3 }
  );
  assert.equal(tooFar.status, 'failed');
  assert.equal(tooFar.reason, 'movement_out_of_range');

  const outside = evaluateParticipantMovement(
    state, 'player', { x: 6, y: 0 },
    { maxDistance: 10, bounds: { x: { min: -5, max: 5 }, y: { min: -5, max: 5 } } }
  );
  assert.equal(outside.status, 'failed');
  assert.equal(outside.reason, 'destination_outside_field');
});

test('moves participants immutably and records movement events', () => {
  const state = createBattleState({ id: 'movement-event-test', participants, createdAt: 1 });
  const next = moveParticipant(
    state, 'player', { x: 1, y: 2, elevation: 0 },
    { maxDistance: 3 }, 2
  );
  assert.deepEqual(next.participants[0].position, { x: 1, y: 2, elevation: 0 });
  assert.deepEqual(state.participants[0].position, { x: 0, y: 0, elevation: 0 });
  assert.equal(next.events[0].type, 'participant_moved');
  assert.deepEqual(next.events[0].startPosition, { x: 0, y: 0, elevation: 0 });
  assert.deepEqual(next.events[0].endPosition, { x: 1, y: 2, elevation: 0 });
  assert.equal(next.events[0].distance, Math.sqrt(5));
  assert.equal(next.events[0].timestamp, 2);
});

test('rejects malformed movement definitions, missing coordinates, and inactive actors', () => {
  const state = createBattleState({ id: 'invalid-movement-test', participants });
  assert.equal(
    evaluateParticipantMovement(state, 'player', { x: 1, y: 1 }, { maxDistance: -1 }).reason,
    'invalid_max_distance'
  );
  assert.equal(
    evaluateParticipantMovement(state, 'player', { x: 1, y: 1 }, { maxDistance: 2, dimensions: ['x', 'x'] }).reason,
    'invalid_movement_dimensions'
  );
  assert.equal(
    evaluateParticipantMovement(state, 'player', { x: 1 }, { maxDistance: 2 }).reason,
    'position_coordinate_required'
  );
  const inactive = setParticipantOperationalStatus(state, 'player', 'withdrawn', 2);
  assert.equal(
    evaluateParticipantMovement(inactive, 'player', { x: 1, y: 1 }, { maxDistance: 2 }).reason,
    'participant_not_active'
  );
  assert.throws(
    () => moveParticipant(state, 'player', { x: 10, y: 10 }, { maxDistance: 1 }),
    /movement_out_of_range/
  );
});

test('movement respects the explicitly selected participant turn', () => {
  const state = createBattleState({ id: 'movement-turn-test', participants });
  const active = beginParticipantTurn(state, 'player', 1);
  assert.equal(
    evaluateParticipantMovement(active, 'enemy', { x: 4, y: 0 }, { maxDistance: 2 }).reason,
    'not_active_participant'
  );
  assert.equal(
    evaluateParticipantMovement(active, 'player', { x: 1, y: 0 }, { maxDistance: 2 }).status,
    'ready'
  );
});


test('evaluates a multi-point route and totals each segment distance', () => {
  const state = createBattleState({ id: 'path-test', participants });
  const result = evaluateMovementPath(
    state, 'player', [{ x: 1, y: 0, elevation: 0 }, { x: 1, y: 2, elevation: 0 }],
    { maxDistance: 3 }
  );
  assert.equal(result.status, 'ready');
  assert.equal(result.distance, 3);
  assert.deepEqual(result.endPosition, { x: 1, y: 2, elevation: 0 });
  assert.equal(state.participants[0].position.x, 0);
});

test('detects an obstacle crossed between route waypoints', () => {
  const state = createBattleState({ id: 'blocked-path-test', participants });
  const result = evaluateMovementPath(
    state, 'player', [{ x: 4, y: 0, elevation: 0 }],
    { maxDistance: 5, obstacles: [{ id: 'rock-wall', minX: 1, maxX: 2, minY: -1, maxY: 1 }] }
  );
  assert.equal(result.status, 'failed');
  assert.equal(result.reason, 'path_blocked');
  assert.equal(result.obstacleId, 'rock-wall');
});

test('rejects invalid route data, obstacle shapes, and paths exceeding distance', () => {
  const state = createBattleState({ id: 'bad-path-test', participants });
  assert.equal(evaluateMovementPath(state, 'player', [], { maxDistance: 5 }).reason,
    'waypoints_must_be_non_empty_object_array');
  assert.equal(evaluateMovementPath(state, 'player', [{ x: 1, y: 1 }], {
    maxDistance: 5, obstacles: [{ minX: 3, maxX: 1, minY: 0, maxY: 1 }]
  }).reason, 'invalid_obstacle_bounds');
  assert.equal(evaluateMovementPath(state, 'player', [{ x: 4, y: 0, elevation: 0 }], {
    maxDistance: 3
  }).reason, 'movement_out_of_range');
});

test('applies a clear multi-point route immutably and records its path', () => {
  const state = createBattleState({ id: 'apply-path-test', participants, createdAt: 1 });
  const next = moveParticipantAlongPath(
    state, 'player', [{ x: 1, y: 0, elevation: 0 }, { x: 1, y: 1, elevation: 0 }],
    { maxDistance: 3 }, 2
  );
  assert.deepEqual(next.participants[0].position, { x: 1, y: 1, elevation: 0 });
  assert.deepEqual(state.participants[0].position, { x: 0, y: 0, elevation: 0 });
  assert.equal(next.events[0].type, 'participant_moved_along_path');
  assert.equal(next.events[0].waypoints.length, 2);
  assert.equal(next.events[0].distance, 2);
  assert.equal(next.events[0].timestamp, 2);
  assert.throws(() => moveParticipantAlongPath(
    state, 'player', [{ x: 4, y: 0, elevation: 0 }],
    { maxDistance: 5, obstacles: [{ minX: 1, maxX: 2, minY: -1, maxY: 1 }] }
  ), /path_blocked/);
});



test('evaluates clear and blocked line of sight between participants', () => {
  const state = createBattleState({ id: 'line-of-sight-test', participants });
  assert.deepEqual(evaluateLineOfSight(state, 'player', 'enemy'), { status: 'clear', reason: null });
  const blocked = evaluateLineOfSight(state, 'player', 'enemy', {
    obstacles: [{ id: 'stone-pillar', minX: 1, maxX: 2, minY: -1, maxY: 1 }]
  });
  assert.equal(blocked.status, 'blocked');
  assert.equal(blocked.reason, 'line_of_sight_blocked');
  assert.equal(blocked.obstacleId, 'stone-pillar');
});

test('rejects invalid line-of-sight inputs and obstacle definitions', () => {
  const state = createBattleState({ id: 'invalid-los-test', participants });
  assert.equal(evaluateLineOfSight(state, 'player', 'missing').reason, 'participant_not_in_battle');
  assert.equal(evaluateLineOfSight(state, 'player', 'enemy', {
    obstacles: [{ minX: 4, maxX: 1, minY: 0, maxY: 1 }]
  }).reason, 'invalid_obstacle_bounds');
  const noPosition = createBattleState({
    id: 'no-los-position', participants: [{ id: 'a', name: 'A', team: 'player' }, { id: 'b', name: 'B', team: 'enemy' }]
  });
  assert.equal(evaluateLineOfSight(noPosition, 'a', 'b').reason, 'position_coordinate_required');
});

test('action definitions can require clear line of sight', () => {
  const state = createBattleState({ id: 'los-action-test', participants });
  const action = { actorId: 'player', targetId: 'enemy', type: 'strike' };
  const ready = evaluateBattleAction(state, action, {
    targetPolicy: 'required',
    lineOfSight: { obstacles: [] }
  });
  assert.equal(ready.status, 'ready');
  assert.equal(ready.lineOfSight.status, 'clear');
  const blocked = evaluateBattleAction(state, action, {
    targetPolicy: 'required',
    lineOfSight: { obstacles: [{ minX: 1, maxX: 2, minY: -1, maxY: 1 }] }
  });
  assert.equal(blocked.status, 'failed');
  assert.equal(blocked.reason, 'line_of_sight_blocked');
});


test('orders active participants by explicit initiative and preserves input order on ties', () => {
  const state = createBattleState({ id: 'initiative-order-test', participants });
  const result = evaluateInitiativeOrder(state, { player: 5, enemy: 8 });
  assert.equal(result.status, 'ready');
  assert.deepEqual(result.order, [
    { position: 1, participantId: 'enemy', initiative: 8 },
    { position: 2, participantId: 'player', initiative: 5 }
  ]);
  const tied = evaluateInitiativeOrder(state, { player: 7, enemy: 7 });
  assert.deepEqual(tied.order.map(item => item.participantId), ['player', 'enemy']);
});

test('initiative ordering excludes incapacitated and withdrawn participants', () => {
  const state = createBattleState({
    id: 'initiative-status-test',
    participants: [
      participants[0],
      { ...participants[1], operationalStatus: 'incapacitated' },
      { id: 'ally', name: 'Союзник', team: 'player', operationalStatus: 'withdrawn' }
    ]
  });
  const result = evaluateInitiativeOrder(state, { player: 3 });
  assert.equal(result.status, 'ready');
  assert.deepEqual(result.order.map(item => item.participantId), ['player']);
});

test('initiative ordering rejects missing, unknown, and non-finite values', () => {
  const state = createBattleState({ id: 'invalid-initiative-test', participants });
  assert.equal(evaluateInitiativeOrder(state, { player: 1 }).reason, 'initiative_value_required');
  assert.equal(evaluateInitiativeOrder(state, { player: 1, enemy: 2, missing: 3 }).reason,
    'initiative_for_unknown_participant');
  assert.equal(evaluateInitiativeOrder(state, { player: 1, enemy: Infinity }).reason,
    'initiative_value_must_be_finite');
  assert.equal(evaluateInitiativeOrder(state, []).reason, 'initiative_values_must_be_object');
});

test('initiative ordering does not mutate battle state or begin a turn', () => {
  const state = createBattleState({ id: 'initiative-readonly-test', participants });
  const result = evaluateInitiativeOrder(state, { player: 4, enemy: 9 });
  assert.equal(result.status, 'ready');
  assert.equal(state.activeParticipantId, null);
  assert.equal(state.events.length, 0);
  assert.equal(state.turn, 1);
});

test('queued turns follow initiative order and advance rounds after all turns', () => {
  const state = createBattleState({ id: 'queued-round-test', participants });
  const created = createTurnQueue(state, { player: 4, enemy: 9 });
  assert.equal(created.status, 'ready');
  let currentState = state;
  let queue = created.queue;
  let next = beginNextQueuedTurn(currentState, queue, 10);
  assert.equal(next.participantId, 'enemy');
  assert.equal(next.queue.round, 1);
  currentState = next.state;
  queue = next.queue;
  let ended = endQueuedParticipantTurn(currentState, queue, 'enemy', 11);
  assert.equal(ended.status, 'ready');
  currentState = ended.state;
  queue = ended.queue;
  next = beginNextQueuedTurn(currentState, queue, 12);
  assert.equal(next.participantId, 'player');
  currentState = next.state;
  queue = next.queue;
  ended = endQueuedParticipantTurn(currentState, queue, 'player', 13);
  currentState = ended.state;
  queue = ended.queue;
  next = beginNextQueuedTurn(currentState, queue, 14);
  assert.equal(next.participantId, 'enemy');
  assert.equal(next.queue.round, 2);
  assert.equal(next.state.turn, 3);
});

test('queued turns skip participants who become inactive before their turn', () => {
  const state = createBattleState({ id: 'queued-skip-test', participants });
  const created = createTurnQueue(state, { player: 4, enemy: 9 });
  const enemyTurn = beginNextQueuedTurn(state, created.queue, 20);
  const endedEnemy = endQueuedParticipantTurn(enemyTurn.state, enemyTurn.queue, 'enemy', 21);
  const unavailable = setParticipantOperationalStatus(endedEnemy.state, 'player', 'incapacitated', 22);
  const next = beginNextQueuedTurn(unavailable, endedEnemy.queue, 23);
  assert.equal(next.status, 'ready');
  assert.equal(next.participantId, 'enemy');
  assert.equal(next.queue.round, 2);
});

test('queued turn helpers reject invalid queue use and do not mutate inputs', () => {
  const state = createBattleState({ id: 'queued-invalid-test', participants });
  const created = createTurnQueue(state, { player: 4, enemy: 9 });
  const snapshot = JSON.stringify(created.queue);
  const started = beginNextQueuedTurn(state, created.queue, 30);
  assert.equal(JSON.stringify(created.queue), snapshot);
  assert.equal(endQueuedParticipantTurn(state, created.queue, 'player').reason,
    'participant_does_not_own_queued_turn');
  assert.equal(beginNextQueuedTurn(started.state, started.queue).reason,
    'previous_turn_not_ended');
  assert.equal(beginNextQueuedTurn(state, { round: 0, order: [], completed: [], activeParticipantId: null }).reason,
    'invalid_turn_queue');
});


test('unified turn action dispatcher requires the active participant', () => {
  const state = createBattleState({ id: 'turn-dispatch-owner', participants });
  assert.equal(evaluateTurnAction(state, { kind: 'battle_action', actorId: 'player', action: { type: 'strike', actorId: 'player' } }).reason, 'no_active_turn');
  const active = beginParticipantTurn(state, 'player', 1);
  assert.equal(evaluateTurnAction(active, { kind: 'battle_action', actorId: 'enemy', action: { type: 'strike', actorId: 'enemy' } }).reason, 'not_active_participant');
});

test('unified turn action dispatcher evaluates a standard battle action', () => {
  const state = beginParticipantTurn(createBattleState({ id: 'turn-dispatch-standard', participants }), 'player', 1);
  const result = evaluateTurnAction(state, {
    kind: 'battle_action',
    actorId: 'player',
    action: { type: 'strike', actorId: 'player', targetId: 'enemy' }
  }, { battleAction: { targetPolicy: 'required', requirements: ['target_is_opponent'] } });
  assert.equal(result.status, 'ready');
  assert.equal(result.evaluation.checks[0].passed, true);
});

test('unified turn action dispatcher evaluates movement and routes', () => {
  const state = beginParticipantTurn(createBattleState({ id: 'turn-dispatch-move', participants }), 'player', 1);
  const movement = evaluateTurnAction(state, {
    kind: 'movement', actorId: 'player', destination: { x: 1, y: 0 }
  }, { movement: { maxDistance: 2 } });
  assert.equal(movement.status, 'ready');
  const path = evaluateTurnAction(state, {
    kind: 'movement_path', actorId: 'player', waypoints: [{ x: 1, y: 0 }, { x: 1, y: 1 }]
  }, { movement: { maxDistance: 3 } });
  assert.equal(path.status, 'ready');
});

test('unified turn action dispatcher evaluates owned Gu activation', () => {
  const withGu = createBattleState({
    id: 'turn-dispatch-gu',
    participants: [
      { ...participants[0], gu: ['gu-test'], resources: { essence: 5 } },
      participants[1]
    ]
  });
  const state = beginParticipantTurn(withGu, 'player', 1);
  const result = evaluateTurnAction(state, {
    kind: 'gu_activation', actorId: 'player', guId: 'gu-test'
  }, { guActivation: { id: 'gu-test', activationCosts: { essence: 2 } } });
  assert.equal(result.status, 'ready');
  assert.deepEqual(result.evaluation.costs, { essence: 2 });
});

test('unified turn action dispatcher validates queued turn completion', () => {
  const state = createBattleState({ id: 'turn-dispatch-end', participants });
  const created = createTurnQueue(state, { player: 9, enemy: 2 });
  const started = beginNextQueuedTurn(state, created.queue, 1);
  const result = evaluateTurnAction(started.state, {
    kind: 'end_turn', actorId: 'player', queue: started.queue
  });
  assert.equal(result.status, 'ready');
  assert.equal(result.evaluation.round, 1);
  assert.equal(evaluateTurnAction(started.state, {
    kind: 'end_turn', actorId: 'enemy', queue: started.queue
  }).reason, 'not_active_participant');
});

test('unified turn action dispatcher explicitly rejects unsupported item use', () => {
  const state = beginParticipantTurn(createBattleState({ id: 'turn-dispatch-item', participants }), 'player', 1);
  assert.equal(evaluateTurnAction(state, {
    kind: 'item_use', actorId: 'player', itemId: 'unknown-item'
  }).reason, 'item_not_owned_or_insufficient_quantity');
});

test('unified turn action dispatcher rejects malformed and unknown action kinds', () => {
  const state = beginParticipantTurn(createBattleState({ id: 'turn-dispatch-invalid', participants }), 'player', 1);
  assert.equal(evaluateTurnAction(state, { kind: 'battle_action', actorId: 'player', action: { type: 'strike', actorId: 'enemy' } }).reason, 'battle_action_actor_mismatch');
  assert.equal(evaluateTurnAction(state, { kind: 'teleport', actorId: 'player' }).reason, 'unsupported_turn_action_kind');
});


test('participant item inventories validate ids and positive stack quantities', () => {
  assert.throws(() => createBattleState({ id: 'bad-item-inventory', participants: [
    { ...participants[0], items: [{ id: 'herb', quantity: 0 }] }, participants[1]
  ] }), /positive integer quantities/);
  assert.throws(() => createBattleState({ id: 'duplicate-item-inventory', participants: [
    { ...participants[0], items: [{ id: 'herb', quantity: 1 }, { id: 'herb', quantity: 2 }] }, participants[1]
  ] }), /duplicate item ids/);
});

test('item use evaluation checks ownership and requested quantity without mutation', () => {
  const state = createBattleState({ id: 'item-evaluation', participants: [
    { ...participants[0], items: [{ id: 'herb', quantity: 3 }] }, participants[1]
  ] });
  const ready = evaluateItemUse(state, { actorId: 'player', itemId: 'herb', quantity: 2 });
  assert.equal(ready.status, 'ready');
  assert.equal(ready.available, 3);
  assert.equal(evaluateItemUse(state, { actorId: 'player', itemId: 'herb', quantity: 4 }).reason,
    'item_not_owned_or_insufficient_quantity');
  assert.equal(state.participants[0].items[0].quantity, 3);
});

test('item use evaluation rejects malformed item ids and quantities', () => {
  const state = createBattleState({ id: 'item-invalid-input', participants });
  assert.equal(evaluateItemUse(state, { actorId: 'player', itemId: '' }).reason, 'item_id_required');
  assert.equal(evaluateItemUse(state, { actorId: 'player', itemId: 'herb', quantity: 0 }).reason,
    'item_quantity_must_be_positive_integer');
});

test('unified turn action dispatcher evaluates owned item stacks only on active turn', () => {
  const state = beginParticipantTurn(createBattleState({ id: 'item-turn-dispatch', participants: [
    { ...participants[0], items: [{ id: 'herb', quantity: 2 }] }, participants[1]
  ] }), 'player', 1);
  const ready = evaluateTurnAction(state, { kind: 'item_use', actorId: 'player', itemId: 'herb' });
  assert.equal(ready.status, 'ready');
  assert.equal(evaluateTurnAction(state, { kind: 'item_use', actorId: 'player', itemId: 'missing' }).status,
    'failed');
});

test('confirmed item consumption decrements stacks immutably and records an event', () => {
  const state = beginParticipantTurn(createBattleState({ id: 'item-consume', participants: [
    { ...participants[0], items: [{ id: 'herb', quantity: 3 }, { id: 'pill', quantity: 1 }] },
    participants[1]
  ] }), 'player', 1);
  const next = consumeBattleItem(state, 'player', 'herb', 2, 10);
  assert.deepEqual(next.participants[0].items, [{ id: 'herb', quantity: 1 }, { id: 'pill', quantity: 1 }]);
  assert.equal(next.events.at(-1).type, 'battle_item_consumed');
  assert.equal(next.events.at(-1).remaining, 1);
  assert.equal(state.participants[0].items[0].quantity, 3);
});

test('confirmed item consumption removes an empty stack and rejects insufficient stock', () => {
  const state = beginParticipantTurn(createBattleState({ id: 'item-remove-stack', participants: [
    { ...participants[0], items: [{ id: 'herb', quantity: 1 }] }, participants[1]
  ] }), 'player', 1);
  const next = consumeBattleItem(state, 'player', 'herb', 1, 11);
  assert.deepEqual(next.participants[0].items, []);
  assert.throws(() => consumeBattleItem(state, 'player', 'herb', 2), /not ready/);
});

test('item consumption requires the active participant turn', () => {
  const state = createBattleState({ id: 'item-wrong-turn', participants: [
    { ...participants[0], items: [{ id: 'herb', quantity: 1 }] }, participants[1]
  ] });
  assert.throws(() => consumeBattleItem(state, 'player', 'herb'), /active participant/);
});


test('successful item resolution applies declared effects and consumes the stack atomically', () => {
  const state = beginParticipantTurn(createBattleState({ id: 'item-resolve-success', participants: [
    { ...participants[0], items: [{ id: 'healing-herb', quantity: 2 }], body: { condition: 'worn' } },
    participants[1]
  ] }), 'player', 1);
  const next = resolveBattleItemUse(
    state,
    { actorId: 'player', itemId: 'healing-herb', quantity: 1 },
    { id: 'healing-herb', effects: [
      { type: 'set_participant_field', participantId: 'player', section: 'body', field: 'condition', value: 'steady' }
    ] },
    20
  );
  assert.equal(next.participants[0].body.condition, 'steady');
  assert.deepEqual(next.participants[0].items, [{ id: 'healing-herb', quantity: 1 }]);
  assert.equal(next.events.at(-1).type, 'battle_item_use_resolved');
  assert.equal(next.events.at(-1).effects.length, 1);
  assert.equal(state.participants[0].body.condition, 'worn');
  assert.equal(state.participants[0].items[0].quantity, 2);
});


test('status instances are stored as opaque unique ids without invented duration or effects', () => {
  const state = createBattleState({ id: 'status-state', participants: [
    { ...participants[0], statuses: ['poison-instance-a'] }, participants[1]
  ] });
  assert.deepEqual(state.participants[0].statuses, ['poison-instance-a']);
  assert.deepEqual(state.participants[1].statuses, []);
  assert.throws(() => createBattleState({ id: 'bad-status-list', participants: [
    { ...participants[0], statuses: ['x', 'x'] }, participants[1]
  ] }), /duplicate status instance ids/);
  assert.throws(() => createBattleState({ id: 'bad-status-entry', participants: [
    { ...participants[0], statuses: [''] }, participants[1]
  ] }), /non-empty status instance ids/);
});

test('status application and removal are explicit immutable operations', () => {
  const state = createBattleState({ id: 'status-change', participants });
  const applied = applyParticipantStatus(state, 'player', 'burn-instance-1', 10);
  assert.deepEqual(applied.participants[0].statuses, ['burn-instance-1']);
  assert.equal(applied.events.at(-1).type, 'participant_status_applied');
  assert.deepEqual(state.participants[0].statuses, []);
  const removed = removeParticipantStatus(applied, 'player', 'burn-instance-1', 20);
  assert.deepEqual(removed.participants[0].statuses, []);
  assert.equal(removed.events.at(-1).type, 'participant_status_removed');
  assert.deepEqual(applied.participants[0].statuses, ['burn-instance-1']);
});

test('status change evaluation rejects invalid targets and duplicate or missing instances', () => {
  const state = createBattleState({ id: 'status-evaluation', participants });
  assert.equal(evaluateStatusChange(state, 'player', 's1', 'apply').status, 'ready');
  assert.equal(evaluateStatusChange(applyParticipantStatus(state, 'player', 's1'), 'player', 's1', 'apply').reason,
    'status_instance_already_present');
  assert.equal(evaluateStatusChange(state, 'player', 'missing', 'remove').reason,
    'status_instance_not_present');
  assert.equal(evaluateStatusChange(state, 'missing', 's1', 'apply').reason, 'participant_not_found');
  assert.equal(evaluateStatusChange(state, 'player', '', 'apply').reason, 'status_instance_id_required');
  assert.equal(evaluateStatusChange(state, 'player', 's1', 'expire').reason, 'unsupported_status_operation');
  assert.throws(() => applyParticipantStatus(state, 'player', 's1', Number.NaN), /timestamp must be finite/);
});



test('status categories are optional metadata and can be queried through history', () => {
  const state = createBattleState({ id: 'status-categories', participants });
  const applied = applyParticipantStatus(state, 'player', 'injury-1', 10, null, 'injury');
  assert.deepEqual(applied.participants[0].statusCategories, { 'injury-1': 'injury' });
  const categorized = applyBattleEffects(applied, [{
    type: 'apply_participant_status', participantId: 'enemy',
    statusInstanceId: 'guard-1', category: 'protection',
    source: { type: 'gu', id: 'iron-shell' }
  }], 20);
  const history = getParticipantStatusHistory(categorized, { category: 'protection' });
  assert.equal(history.length, 1);
  assert.equal(history[0].statusInstanceId, 'guard-1');
  assert.equal(history[0].category, 'protection');
  assert.equal(getParticipantStatusHistory(categorized, { category: 'injury' }).length, 1);
  assert.deepEqual(state.participants[0].statusCategories, {});
});

test('status category is removed with its status and malformed categories are rejected', () => {
  const state = createBattleState({ id: 'status-category-removal', participants });
  const applied = applyBattleEffects(state, [{
    type: 'apply_participant_status', participantId: 'player',
    statusInstanceId: 'slow-1', category: 'movement_restriction'
  }], 30);
  const removed = applyBattleEffects(applied, [{
    type: 'remove_participant_status', participantId: 'player',
    statusInstanceId: 'slow-1'
  }], 40);
  assert.deepEqual(removed.participants[0].statusCategories, {});
  assert.equal(getParticipantStatusHistory(removed, { category: 'movement_restriction' }).length, 2);
  assert.throws(() => applyParticipantStatus(state, 'player', 'bad-1', 50, null, 'unknown'), /unsupported status category/);
  assert.deepEqual(validateBattleEffects(state, [{
    type: 'apply_participant_status', participantId: 'player',
    statusInstanceId: 'bad-2', category: 'unknown'
  }]), { valid: false, reason: 'invalid_status_category', index: 0 });
  assert.throws(() => createBattleState({ id: 'bad-category-map', participants: [
    { ...participants[0], statuses: ['s1'], statusCategories: { s1: 'unknown' } }, participants[1]
  ] }), /statusCategories must map/);
});

test('legacy status instances without category metadata remain valid and category filters are checked', () => {
  const state = createBattleState({ id: 'legacy-status-category', participants: [
    { ...participants[0], statuses: ['legacy-1'] }, participants[1]
  ] });
  assert.deepEqual(state.participants[0].statusCategories, {});
  assert.deepEqual(getParticipantStatusHistory(state, { category: 'other' }), []);
  assert.throws(() => getParticipantStatusHistory(state, { category: 'not-a-category' }), /supported status category/);
});

test('status history records direct and effect-driven lifecycle changes with timestamps and sources', () => {
  const state = createBattleState({ id: 'status-history', participants });
  const direct = applyParticipantStatus(state, 'player', 'burn-history-1', 100, {
    type: 'gu', id: 'fire-worm'
  });
  const removed = removeParticipantStatus(direct, 'player', 'burn-history-1', 125, {
    type: 'gu', id: 'fire-worm'
  });
  const effected = applyBattleEffects(removed, [{
    type: 'apply_participant_status', participantId: 'enemy',
    statusInstanceId: 'sealed-history-1', source: { type: 'item', id: 'binding-seal' }
  }], 150);
  const history = getParticipantStatusHistory(effected);
  assert.deepEqual(history.map(event => [event.type, event.participantId, event.statusInstanceId, event.timestamp]), [
    ['participant_status_applied', 'player', 'burn-history-1', 100],
    ['participant_status_removed', 'player', 'burn-history-1', 125],
    ['participant_status_applied', 'enemy', 'sealed-history-1', 150]
  ]);
  assert.deepEqual(getParticipantStatusHistory(effected, { participantId: 'enemy' }).map(event => event.source), [
    { type: 'item', id: 'binding-seal' }
  ]);
  assert.deepEqual(getParticipantStatusHistory(effected, { statusInstanceId: 'burn-history-1' }).length, 2);
  history[0].source.id = 'tampered';
  assert.equal(getParticipantStatusHistory(effected)[0].source.id, 'fire-worm');
  assert.deepEqual(getParticipantStatusHistory(state), []);
});

test('status history includes status effects resolved through battle actions and item use', () => {
  const state = createBattleState({ id: 'status-history-pipelines', participants: [
    { ...participants[0], items: [{ id: 'seal', quantity: 1 }] }, participants[1]
  ] });
  const actionReady = beginParticipantTurn(state, 'player', 1);
  const actionResult = resolveBattleAction(actionReady, {
    actorId: 'player', type: 'bind', targetId: 'enemy'
  }, {
    status: 'success',
    effects: [{ type: 'apply_participant_status', participantId: 'enemy',
      statusInstanceId: 'bound-1', source: { type: 'battle_action', id: 'bind' } }]
  }, {}, 200);
  const itemResult = resolveBattleItemUse(actionReady, { actorId: 'player', itemId: 'seal' }, {
    effects: [{ type: 'apply_participant_status', participantId: 'player',
      statusInstanceId: 'ward-1', source: { type: 'item', id: 'seal' } }]
  }, 250);
  assert.equal(getParticipantStatusHistory(actionResult)[0].timestamp, 200);
  assert.equal(getParticipantStatusHistory(actionResult)[0].source.type, 'battle_action');
  assert.equal(getParticipantStatusHistory(itemResult)[0].timestamp, 250);
  assert.equal(getParticipantStatusHistory(itemResult)[0].source.type, 'item');
});

test('status history filters reject malformed filters', () => {
  const state = createBattleState({ id: 'status-history-filters', participants });
  assert.throws(() => getParticipantStatusHistory(state, null), /filters must be an object/);
  assert.throws(() => getParticipantStatusHistory(state, { participantId: ' ' }), /non-empty string/);
});

test('status sources are recorded, cloned, and can be matched when removing a status', () => {
  const state = createBattleState({ id: 'status-source', participants });
  const applied = applyParticipantStatus(state, 'player', 'burn-source-1', 10, {
    type: 'gu', id: 'fire-worm'
  });
  assert.deepEqual(applied.participants[0].statuses, ['burn-source-1']);
  assert.deepEqual(applied.participants[0].statusSources, [{
    statusInstanceId: 'burn-source-1', type: 'gu', id: 'fire-worm'
  }]);
  assert.deepEqual(state.participants[0].statusSources, []);
  assert.throws(() => removeParticipantStatus(applied, 'player', 'burn-source-1', 20, {
    type: 'item', id: 'herb'
  }), error => error.code === 'status_source_mismatch');
  const removed = removeParticipantStatus(applied, 'player', 'burn-source-1', 30, {
    type: 'gu', id: 'fire-worm'
  });
  assert.deepEqual(removed.participants[0].statuses, []);
  assert.deepEqual(removed.participants[0].statusSources, []);
  assert.deepEqual(applied.participants[0].statusSources, [{
    statusInstanceId: 'burn-source-1', type: 'gu', id: 'fire-worm'
  }]);
});

test('active status snapshots group and count category metadata without mutating state', () => {
  const state = createBattleState({ id: 'status-summary', participants: [
    { ...participants[0], statuses: ['burn-1', 'slow-1', 'legacy-1'],
      statusCategories: { 'burn-1': 'gu_effect', 'slow-1': 'movement_restriction' },
      statusSources: [{ statusInstanceId: 'burn-1', type: 'gu', id: 'fire-worm' }] },
    participants[1]
  ] });
  const before = structuredClone(state);
  assert.deepEqual(getParticipantStatuses(state, 'player'), [
    { statusInstanceId: 'burn-1', category: 'gu_effect', source: { type: 'gu', id: 'fire-worm' } },
    { statusInstanceId: 'slow-1', category: 'movement_restriction', source: null },
    { statusInstanceId: 'legacy-1', category: null, source: null }
  ]);
  assert.deepEqual(summarizeParticipantStatuses(state, 'player'), {
    participantId: 'player',
    total: 3,
    byCategory: { gu_effect: 1, movement_restriction: 1, uncategorized: 1 },
    groups: {
      gu_effect: [{ statusInstanceId: 'burn-1', category: 'gu_effect',
        source: { type: 'gu', id: 'fire-worm' } }],
      movement_restriction: [{ statusInstanceId: 'slow-1', category: 'movement_restriction', source: null }],
      uncategorized: [{ statusInstanceId: 'legacy-1', category: null, source: null }]
    }
  });
  const snapshot = getParticipantStatuses(state, 'player');
  snapshot[0].source.id = 'changed';
  assert.equal(state.participants[0].statusSources[0].id, 'fire-worm');
  assert.deepEqual(state, before);
});

test('active status summary handles no statuses and rejects invalid participant references', () => {
  const state = createBattleState({ id: 'empty-status-summary', participants });
  assert.deepEqual(summarizeParticipantStatuses(state, 'player'), {
    participantId: 'player', total: 0, byCategory: {}, groups: {}
  });
  assert.throws(() => getParticipantStatuses(state, ''), /participantId/);
  assert.throws(() => summarizeParticipantStatuses(state, 'missing'), /not found/);
});

test('status source metadata rejects malformed, duplicate, and orphan records', () => {
  assert.throws(() => createBattleState({ id: 'bad-source-type', participants: [
    { ...participants[0], statuses: ['s1'], statusSources: [{ statusInstanceId: 's1', type: 'unknown', id: 'x' }] },
    participants[1]
  ] }), /statusSources entries require/);
  assert.throws(() => createBattleState({ id: 'orphan-source', participants: [
    { ...participants[0], statusSources: [{ statusInstanceId: 's1', type: 'gu', id: 'x' }] },
    participants[1]
  ] }), /must reference an existing status instance/);
  assert.throws(() => createBattleState({ id: 'duplicate-source', participants: [
    { ...participants[0], statuses: ['s1'], statusSources: [
      { statusInstanceId: 's1', type: 'gu', id: 'a' },
      { statusInstanceId: 's1', type: 'item', id: 'b' }
    ] }, participants[1]
  ] }), /must not contain duplicate status instance ids/);
});

test('declarative status effects preserve source and require a matching source on explicit removal', () => {
  const state = createBattleState({ id: 'status-effect-source', participants });
  const source = { type: 'battle_action', id: 'strike' };
  const applied = applyBattleEffects(state, [{
    type: 'apply_participant_status', participantId: 'enemy',
    statusInstanceId: 'stagger-1', source
  }]);
  assert.deepEqual(applied.participants[1].statusSources, [{
    statusInstanceId: 'stagger-1', type: 'battle_action', id: 'strike'
  }]);
  const mismatch = validateBattleEffects(applied, [{
    type: 'remove_participant_status', participantId: 'enemy',
    statusInstanceId: 'stagger-1', source: { type: 'item', id: 'net' }
  }]);
  assert.deepEqual(mismatch, { valid: false, reason: 'status_source_mismatch', index: 0 });
  const removed = applyBattleEffects(applied, [{
    type: 'remove_participant_status', participantId: 'enemy',
    statusInstanceId: 'stagger-1', source
  }]);
  assert.deepEqual(removed.participants[1].statuses, []);
  assert.deepEqual(removed.participants[1].statusSources, []);
});

test('status effect batches validate source transitions in order', () => {
  const state = createBattleState({ id: 'status-source-sequence', participants });
  const valid = validateBattleEffects(state, [
    { type: 'apply_participant_status', participantId: 'player', statusInstanceId: 's1',
      source: { type: 'environment', id: 'toxic-fog' } },
    { type: 'remove_participant_status', participantId: 'player', statusInstanceId: 's1',
      source: { type: 'environment', id: 'toxic-fog' } }
  ]);
  assert.deepEqual(valid, { valid: true, reason: null });
  const invalid = validateBattleEffects(state, [
    { type: 'apply_participant_status', participantId: 'player', statusInstanceId: 's1',
      source: { type: 'environment', id: 'toxic-fog' } },
    { type: 'remove_participant_status', participantId: 'player', statusInstanceId: 's1',
      source: { type: 'gu', id: 'other-gu' } }
  ]);
  assert.deepEqual(invalid, { valid: false, reason: 'status_source_mismatch', index: 1 });
});

test('status effects validate and apply atomically through the declarative effect system', () => {
  const state = createBattleState({ id: 'status-effect-batch', participants });
  const effects = [
    { type: 'apply_participant_status', participantId: 'player', statusInstanceId: 'burn-1' },
    { type: 'remove_participant_status', participantId: 'player', statusInstanceId: 'burn-1' },
    { type: 'apply_participant_status', participantId: 'enemy', statusInstanceId: 'marked-1' }
  ];
  assert.deepEqual(validateBattleEffects(state, effects), { valid: true, reason: null });
  const next = applyBattleEffects(state, effects);
  assert.deepEqual(next.participants[0].statuses, []);
  assert.deepEqual(next.participants[1].statuses, ['marked-1']);
  assert.deepEqual(state.participants[1].statuses, []);
});

test('status effect batches reject duplicate or missing transitions before any state change', () => {
  const state = createBattleState({ id: 'status-effect-invalid-batch', participants: [
    { ...participants[0], statuses: ['existing-1'] }, participants[1]
  ] });
  const duplicate = validateBattleEffects(state, [
    { type: 'apply_participant_status', participantId: 'player', statusInstanceId: 'new-1' },
    { type: 'apply_participant_status', participantId: 'player', statusInstanceId: 'new-1' }
  ]);
  assert.equal(duplicate.valid, false);
  assert.equal(duplicate.reason, 'status_instance_already_present');
  assert.equal(duplicate.index, 1);
  const missing = validateBattleEffects(state, [
    { type: 'remove_participant_status', participantId: 'player', statusInstanceId: 'absent-1' }
  ]);
  assert.equal(missing.valid, false);
  assert.equal(missing.reason, 'status_instance_not_present');
  assert.throws(() => applyBattleEffects(state, [
    { type: 'apply_participant_status', participantId: 'player', statusInstanceId: 'new-1' },
    { type: 'remove_participant_status', participantId: 'player', statusInstanceId: 'absent-1' }
  ]), /Invalid battle effects/);
  assert.deepEqual(state.participants[0].statuses, ['existing-1']);
});

test('item resolution can apply a status effect and consume only after the whole batch validates', () => {
  const state = beginParticipantTurn(createBattleState({ id: 'item-status-effect', participants: [
    { ...participants[0], items: [{ id: 'seal', quantity: 2 }] }, participants[1]
  ] }), 'player', 1);
  const next = resolveBattleItemUse(state, { actorId: 'player', itemId: 'seal' }, {
    effects: [{ type: 'apply_participant_status', participantId: 'enemy', statusInstanceId: 'sealed-1' }]
  }, 40);
  assert.deepEqual(next.participants[1].statuses, ['sealed-1']);
  assert.deepEqual(next.participants[0].items, [{ id: 'seal', quantity: 1 }]);
  const beforeInvalid = structuredClone(state);
  assert.throws(() => resolveBattleItemUse(state, { actorId: 'player', itemId: 'seal' }, {
    effects: [
      { type: 'apply_participant_status', participantId: 'enemy', statusInstanceId: 'new-1' },
      { type: 'apply_participant_status', participantId: 'enemy', statusInstanceId: 'new-1' }
    ]
  }, 41), /Invalid item effects/);
  assert.deepEqual(state, beforeInvalid);
});

test('item resolution rejects invalid effects without consuming the item or mutating state', () => {
  const state = beginParticipantTurn(createBattleState({ id: 'item-resolve-invalid', participants: [
    { ...participants[0], items: [{ id: 'herb', quantity: 1 }] }, participants[1]
  ] }), 'player', 1);
  const originalState = structuredClone(state);
  assert.throws(() => resolveBattleItemUse(state,
    { actorId: 'player', itemId: 'herb' },
    { effects: [{ type: 'execute_code', source: 'not-allowed' }] }), /Invalid item effects/);
  assert.equal(state.participants[0].items[0].quantity, 1);
  assert.deepEqual(state, originalState);
});
test('item resolution validates definition identity, effect shape, and ownership', () => {
  const state = beginParticipantTurn(createBattleState({ id: 'item-resolve-invalid-definition', participants: [
    { ...participants[0], items: [{ id: 'herb', quantity: 1 }] }, participants[1]
  ] }), 'player', 1);
  assert.throws(() => resolveBattleItemUse(state, { actorId: 'player', itemId: 'herb' },
    { id: 'other', effects: [] }), /does not match/);
  assert.throws(() => resolveBattleItemUse(state, { actorId: 'player', itemId: 'herb' },
    { effects: {} }), /effects must be an array/);
  assert.throws(() => resolveBattleItemUse(state, { actorId: 'player', itemId: 'missing' },
    { effects: [] }), /not ready/);
});

test('item resolution can apply an explicitly empty effect list and still consume', () => {
  const state = beginParticipantTurn(createBattleState({ id: 'item-resolve-empty', participants: [
    { ...participants[0], items: [{ id: 'token', quantity: 1 }] }, participants[1]
  ] }), 'player', 1);
  const next = resolveBattleItemUse(state, { actorId: 'player', itemId: 'token' }, { effects: [] }, 30);
  assert.deepEqual(next.participants[0].items, []);
  assert.equal(next.events.at(-1).type, 'battle_item_use_resolved');
});
