/**
 * Path of Gu — Battle Engine foundation.
 *
 * Version 0.1.0 deliberately owns only battle state and event recording.
 * It does not calculate damage, costs, initiative, AI decisions, or database writes.
 */

export const BATTLE_ENGINE_VERSION = '0.2.0';

const isRecord = value =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const cloneRecord = (value, label) => {
  if (value == null) return {};
  if (!isRecord(value)) {
    throw new TypeError(`${label} must be an object`);
  }
  return { ...value };
};

const cloneState = state => ({
  ...state,
  participants: state.participants.map(participant => ({
    ...participant,
    position: participant.position ? { ...participant.position } : undefined,
    body: participant.body ? { ...participant.body } : undefined,
    soul: participant.soul ? { ...participant.soul } : undefined,
    aperture: participant.aperture ? { ...participant.aperture } : undefined,
    knowledge: participant.knowledge ? { ...participant.knowledge } : undefined
  })),
  environment: { ...state.environment },
  events: state.events.map(event => ({ ...event })),
  outcome: state.outcome ? { ...state.outcome } : null
});

function validateParticipant(participant, index) {
  if (!isRecord(participant)) {
    throw new TypeError(`participants[${index}] must be an object`);
  }
  for (const field of ['id', 'name', 'team']) {
    if (typeof participant[field] !== 'string' || !participant[field].trim()) {
      throw new TypeError(`participants[${index}].${field} is required`);
    }
  }
  if (participant.operationalStatus != null &&
      !['active', 'incapacitated', 'withdrawn'].includes(participant.operationalStatus)) {
    throw new TypeError(`participants[${index}].operationalStatus is invalid`);
  }
  for (const field of ['position', 'body', 'soul', 'aperture', 'knowledge']) {
    if (participant[field] != null && !isRecord(participant[field])) {
      throw new TypeError(`participants[${index}].${field} must be an object`);
    }
  }
  if (participant.position) {
    for (const axis of ['x', 'y', 'elevation']) {
      if (participant.position[axis] != null &&
          !Number.isFinite(participant.position[axis])) {
        throw new TypeError(`participants[${index}].position.${axis} must be finite`);
      }
    }
  }
}

/**
 * Create a fresh battle state without inventing combat stats or resource values.
 * Participant-specific body, soul, aperture, position and knowledge data are optional.
 */
export function createBattleState({
  id,
  participants,
  environment = {},
  createdAt = Date.now()
} = {}) {
  if (typeof id !== 'string' || !id.trim()) {
    throw new TypeError('battle id is required');
  }
  if (!Array.isArray(participants) || participants.length < 2) {
    throw new TypeError('a battle requires at least two participants');
  }
  if (!Number.isFinite(createdAt)) {
    throw new TypeError('createdAt must be a finite timestamp');
  }

  participants.forEach(validateParticipant);
  const ids = participants.map(participant => participant.id);
  if (new Set(ids).size !== ids.length) {
    throw new TypeError('participant ids must be unique');
  }
  if (new Set(participants.map(participant => participant.team)).size < 2) {
    throw new TypeError('a battle requires at least two teams');
  }

  return {
    schemaVersion: BATTLE_ENGINE_VERSION,
    id,
    status: 'active',
    phase: 'awaiting_action',
    turn: 1,
    activeParticipantId: null,
    participants: participants.map(participant => ({
      ...participant,
      operationalStatus: participant.operationalStatus ?? 'active',
      position: participant.position ? { ...participant.position } : undefined,
      body: participant.body ? { ...participant.body } : undefined,
      soul: participant.soul ? { ...participant.soul } : undefined,
      aperture: participant.aperture ? { ...participant.aperture } : undefined,
      knowledge: participant.knowledge ? { ...participant.knowledge } : undefined
    })),
    environment: cloneRecord(environment, 'environment'),
    events: [],
    outcome: null,
    createdAt,
    updatedAt: createdAt
  };
}

/** Validate an action envelope. Action effects are intentionally not resolved in v0.1. */
export function validateBattleAction(state, action) {
  if (!isRecord(state) || state.status !== 'active') {
    return { valid: false, reason: 'battle_not_active' };
  }
  if (!isRecord(action)) {
    return { valid: false, reason: 'action_must_be_object' };
  }
  if (typeof action.type !== 'string' || !action.type.trim()) {
    return { valid: false, reason: 'action_type_required' };
  }
  if (typeof action.actorId !== 'string' || !action.actorId.trim()) {
    return { valid: false, reason: 'actor_id_required' };
  }
  const actor = state.participants.find(participant => participant.id === action.actorId);
  if (!actor) {
    return { valid: false, reason: 'actor_not_in_battle' };
  }
  if (actor.operationalStatus !== 'active') {
    return { valid: false, reason: 'actor_not_active' };
  }
  if (state.activeParticipantId &&
      state.activeParticipantId !== action.actorId) {
    return { valid: false, reason: 'not_active_participant' };
  }
  return { valid: true, reason: null };
}

/**
 * Record a validated action as an event.
 * No damage, resource spending, status changes, or turn-order assumptions are made.
 */
export function recordBattleAction(state, action, timestamp = Date.now()) {
  const validation = validateBattleAction(state, action);
  if (!validation.valid) {
    const error = new Error(`Invalid battle action: ${validation.reason}`);
    error.code = validation.reason;
    throw error;
  }
  if (!Number.isFinite(timestamp)) {
    throw new TypeError('timestamp must be a finite number');
  }

  const next = cloneState(state);
  const event = {
    id: next.events.length + 1,
    type: 'action_recorded',
    actorId: action.actorId,
    actionType: action.type,
    payload: isRecord(action.payload) ? { ...action.payload } : {},
    timestamp
  };
  next.events.push(event);
  next.phase = 'action_recorded';
  next.updatedAt = timestamp;
  return next;
}


/**
 * Begin an explicitly selected participant's turn.
 * Selection is supplied by the caller; this version does not calculate initiative.
 */
export function beginParticipantTurn(state, participantId, timestamp = Date.now()) {
  if (!isRecord(state) || state.status !== 'active') {
    throw new Error('Only an active battle can begin a participant turn');
  }
  if (state.activeParticipantId !== null) {
    throw new Error('The previous participant turn must end first');
  }
  const participant = state.participants.find(item => item.id === participantId);
  if (!participant) throw new Error('Participant is not in this battle');
  if (participant.operationalStatus !== 'active') {
    throw new Error('Participant is not able to take a turn');
  }
  if (!Number.isFinite(timestamp)) throw new TypeError('timestamp must be finite');

  const next = cloneState(state);
  next.activeParticipantId = participantId;
  next.phase = 'awaiting_action';
  if (next.events.some(event => event.type === 'participant_turn_ended')) {
    next.turn += 1;
  }
  next.updatedAt = timestamp;
  next.events.push({
    id: next.events.length + 1,
    type: 'participant_turn_started',
    participantId,
    turn: next.turn,
    timestamp
  });
  return next;
}

/** End the current participant turn without choosing the next participant. */
export function endParticipantTurn(state, participantId, timestamp = Date.now()) {
  if (!isRecord(state) || state.status !== 'active') {
    throw new Error('Only an active battle can end a participant turn');
  }
  if (!state.activeParticipantId || state.activeParticipantId !== participantId) {
    throw new Error('Participant does not own the active turn');
  }
  if (!Number.isFinite(timestamp)) throw new TypeError('timestamp must be finite');

  const next = cloneState(state);
  next.events.push({
    id: next.events.length + 1,
    type: 'participant_turn_ended',
    participantId,
    turn: next.turn,
    timestamp
  });
  next.activeParticipantId = null;
  next.phase = 'awaiting_action';
  next.updatedAt = timestamp;
  return next;
}

/**
 * Change operational availability. This is not a health/death system:
 * no cause, damage, recovery, or permanent fate is inferred.
 */
export function setParticipantOperationalStatus(
  state,
  participantId,
  operationalStatus,
  timestamp = Date.now()
) {
  if (!isRecord(state) || state.status !== 'active') {
    throw new Error('Only an active battle can change participant status');
  }
  if (!['active', 'incapacitated', 'withdrawn'].includes(operationalStatus)) {
    throw new TypeError('Unsupported participant operational status');
  }
  const index = state.participants.findIndex(item => item.id === participantId);
  if (index < 0) throw new Error('Participant is not in this battle');
  if (!Number.isFinite(timestamp)) throw new TypeError('timestamp must be finite');

  const next = cloneState(state);
  const previousStatus = next.participants[index].operationalStatus;
  next.participants[index].operationalStatus = operationalStatus;
  if (next.activeParticipantId === participantId && operationalStatus !== 'active') {
    next.activeParticipantId = null;
  }
  next.events.push({
    id: next.events.length + 1,
    type: 'participant_status_changed',
    participantId,
    previousStatus,
    operationalStatus,
    timestamp
  });
  next.updatedAt = timestamp;
  return next;
}

/** Finish a battle with an explicit result; the engine does not infer victory. */
export function finishBattle(state, outcome, timestamp = Date.now()) {
  if (!isRecord(state) || state.status !== 'active') {
    throw new Error('Only an active battle can be finished');
  }
  if (!isRecord(outcome) ||
      !['victory', 'defeat', 'retreat', 'draw'].includes(outcome.type)) {
    throw new TypeError('outcome.type must be victory, defeat, retreat, or draw');
  }
  if (!Number.isFinite(timestamp)) {
    throw new TypeError('timestamp must be a finite number');
  }

  const next = cloneState(state);
  next.status = 'completed';
  next.phase = 'completed';
  next.outcome = { ...outcome };
  next.updatedAt = timestamp;
  return next;
}
