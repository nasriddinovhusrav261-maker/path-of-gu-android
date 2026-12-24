import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BATTLE_ENGINE_VERSION,
  createBattleState,
  validateBattleAction,
  recordBattleAction,
  finishBattle,
  beginParticipantTurn,
  endParticipantTurn,
  setParticipantOperationalStatus,
  evaluateBattleAction,
  resolveBattleAction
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

test('creates a neutral battle state without inventing combat statistics', () => {
  const state = createBattleState({
    id: 'test-battle',
    participants,
    environment: { locationId: 'test-clearing' },
    createdAt: 100
  });

  assert.equal(BATTLE_ENGINE_VERSION, '0.3.0');
  assert.equal(state.status, 'active');
  assert.equal(state.phase, 'awaiting_action');
  assert.equal(state.turn, 1);
  assert.equal(state.activeParticipantId, null);
  assert.equal(state.events.length, 0);
  assert.equal(state.participants[0].aperture.rank, 1);
  assert.equal('health' in state.participants[0], false);
  assert.equal(state.outcome, null);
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

test('records explicit success and failure outcomes without applying game effects', () => {
  const state = createBattleState({ id: 'resolution-test', participants, createdAt: 1 });
  const action = { type: 'strike', actorId: 'player', targetId: 'enemy' };
  const success = resolveBattleAction(
    state,
    action,
    { status: 'success', effects: [{ type: 'damage', amount: 'unresolved' }] },
    { targetPolicy: 'required' },
    2
  );
  assert.equal(success.events[0].status, 'success');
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
