/**
 * Path of Gu — Battle Engine.
 *
 * This module contains the accumulated v0.1.0–v0.22.0 foundation:
 * battle state, explicit turns, action evaluation, resource reservations,
 * declarative effects, Gu activation availability, target-range evaluation, movement, line of sight, initiative ordering, and round-based turn queues, unified turn-action evaluation, and basic item inventory and use.
 *
 * It does not define damage formulas, initiative values, AI decisions,
 * Gu-specific power formulas, or database persistence.
 */

export const BATTLE_ENGINE_VERSION = '0.22.0';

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
    knowledge: participant.knowledge ? { ...participant.knowledge } : undefined,
    resources: participant.resources ? { ...participant.resources } : undefined,
    gu: participant.gu ? [...participant.gu] : undefined,
    items: participant.items ? participant.items.map(item => ({ ...item })) : [],
    guAvailability: participant.guAvailability ? { ...participant.guAvailability } : {},
    statuses: participant.statuses ? [...participant.statuses] : [],
    statusSources: participant.statusSources ? participant.statusSources.map(source => ({ ...source })) : [],
    statusCategories: participant.statusCategories ? { ...participant.statusCategories } : {}
  })),
  environment: { ...state.environment },
  events: state.events.map(event => ({ ...event })),
  outcome: state.outcome ? { ...state.outcome } : null,
  reservations: (state.reservations ?? []).map(item => ({ ...item, costs: { ...item.costs } }))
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
  for (const field of ['position', 'body', 'soul', 'aperture', 'knowledge', 'resources']) {
    if (participant[field] != null && !isRecord(participant[field])) {
      throw new TypeError(`participants[${index}].${field} must be an object`);
    }
  }
  if (participant.gu != null && (!Array.isArray(participant.gu) || participant.gu.some(id => typeof id !== 'string' || !id.trim()))) {
    throw new TypeError(`participants[${index}].gu must be an array of non-empty Gu ids`);
  }
  if (participant.gu && new Set(participant.gu).size !== participant.gu.length) {
    throw new TypeError(`participants[${index}].gu must not contain duplicate Gu ids`);
  }
  if (participant.items != null && !Array.isArray(participant.items)) {
    throw new TypeError(`participants[${index}].items must be an array`);
  }
  const itemIds = (participant.items ?? []).map(item => {
    if (!isRecord(item) || typeof item.id !== 'string' || !item.id.trim() ||
        !Number.isSafeInteger(item.quantity) || item.quantity < 1) {
      throw new TypeError(`participants[${index}].items must contain item ids and positive integer quantities`);
    }
    return item.id;
  });
  if (new Set(itemIds).size !== itemIds.length) {
    throw new TypeError(`participants[${index}].items must not contain duplicate item ids`);
  }
  if (participant.statuses != null &&
      (!Array.isArray(participant.statuses) ||
       participant.statuses.some(id => typeof id !== 'string' || !id.trim()))) {
    throw new TypeError(`participants[${index}].statuses must be an array of non-empty status instance ids`);
  }
  if (participant.statuses && new Set(participant.statuses).size !== participant.statuses.length) {
    throw new TypeError(`participants[${index}].statuses must not contain duplicate status instance ids`);
  }
  if (participant.statusCategories != null &&
      (!isRecord(participant.statusCategories) ||
       Object.entries(participant.statusCategories).some(([statusId, category]) =>
         !(participant.statuses ?? []).includes(statusId) || !validateStatusCategory(category)))) {
    throw new TypeError(`participants[${index}].statusCategories must map existing status IDs to supported categories`);
  }
  if (participant.statusSources != null && !Array.isArray(participant.statusSources)) {
    throw new TypeError(`participants[${index}].statusSources must be an array`);
  }
  const sourceIds = (participant.statusSources ?? []).map(source => {
    if (!isRecord(source) || typeof source.statusInstanceId !== 'string' ||
        !source.statusInstanceId.trim() ||
        !['gu', 'item', 'battle_action', 'environment', 'other'].includes(source.type) ||
        typeof source.id !== 'string' || !source.id.trim()) {
      throw new TypeError(`participants[${index}].statusSources entries require statusInstanceId, supported type, and source id`);
    }
    if (!(participant.statuses ?? []).includes(source.statusInstanceId)) {
      throw new TypeError(`participants[${index}].statusSources must reference an existing status instance`);
    }
    return source.statusInstanceId;
  });
  if (new Set(sourceIds).size !== sourceIds.length) {
    throw new TypeError(`participants[${index}].statusSources must not contain duplicate status instance ids`);
  }
  if (participant.guAvailability != null && !isRecord(participant.guAvailability)) {
    throw new TypeError(`participants[${index}].guAvailability must be an object`);
  }
  for (const [guId, status] of Object.entries(participant.guAvailability ?? {})) {
    if (!participant.gu?.includes(guId) || !['available', 'temporarily_unavailable'].includes(status)) {
      throw new TypeError(`participants[${index}].guAvailability contains an invalid Gu id or status`);
    }
  }
  if (participant.resources) {
    for (const [resource, amount] of Object.entries(participant.resources)) {
      if (!resource.trim() || !Number.isFinite(amount) || amount < 0) {
        throw new TypeError(`participants[${index}].resources must contain non-negative finite balances`);
      }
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
      knowledge: participant.knowledge ? { ...participant.knowledge } : undefined,
      resources: participant.resources ? { ...participant.resources } : undefined,
      gu: participant.gu ? [...participant.gu] : undefined,
      items: participant.items ? participant.items.map(item => ({ ...item })) : [],
      guAvailability: participant.guAvailability ? { ...participant.guAvailability } : {},
      statuses: participant.statuses ? [...participant.statuses] : [],
      statusCategories: participant.statusCategories ? { ...participant.statusCategories } : {},
      statusSources: participant.statusSources ? participant.statusSources.map(source => ({ ...source })) : [],
      statusCategories: participant.statusCategories ? { ...participant.statusCategories } : {}
    })),
    environment: cloneRecord(environment, 'environment'),
    events: [],
    reservations: [],
    outcome: null,
    createdAt,
    updatedAt: createdAt
  };
}

/** Validate an action envelope without applying combat effects. */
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
 * Check whether a straight 2D view segment is clear of caller-supplied
 * axis-aligned rectangular obstacles. Elevation and cover rules are not inferred.
 */
export function evaluateLineOfSight(state, actorId, targetId, definition = {}) {
  if (!isRecord(state) || state.status !== 'active') return { status: 'invalid', reason: 'battle_not_active' };
  if (typeof actorId !== 'string' || !actorId.trim() ||
      typeof targetId !== 'string' || !targetId.trim()) {
    return { status: 'invalid', reason: 'actor_and_target_required' };
  }
  if (!isRecord(definition)) return { status: 'invalid', reason: 'definition_must_be_object' };
  const actor = state.participants.find(item => item.id === actorId);
  const target = state.participants.find(item => item.id === targetId);
  if (!actor || !target) return { status: 'invalid', reason: 'participant_not_in_battle' };
  if (!actor.position || !target.position ||
      !Number.isFinite(actor.position.x) || !Number.isFinite(actor.position.y) ||
      !Number.isFinite(target.position.x) || !Number.isFinite(target.position.y)) {
    return { status: 'invalid', reason: 'position_coordinate_required' };
  }
  const obstacles = definition.obstacles ?? [];
  if (!Array.isArray(obstacles)) return { status: 'invalid', reason: 'obstacles_must_be_array' };
  for (const obstacle of obstacles) {
    if (!isRecord(obstacle) || !Number.isFinite(obstacle.minX) ||
        !Number.isFinite(obstacle.maxX) || !Number.isFinite(obstacle.minY) ||
        !Number.isFinite(obstacle.maxY) || obstacle.minX > obstacle.maxX ||
        obstacle.minY > obstacle.maxY) {
      return { status: 'invalid', reason: 'invalid_obstacle_bounds' };
    }
  }
  const obstacle = obstacles.find(item => segmentIntersectsObstacle(
    actor.position, target.position, item
  ));
  return obstacle
    ? { status: 'blocked', reason: 'line_of_sight_blocked', obstacleId: obstacle.id ?? null }
    : { status: 'clear', reason: null };
}


/**
 * Evaluate geometric distance using caller-supplied coordinates and range.
 * Coordinates are abstract world units; no game scale or combat range is assumed.
 */
export function evaluateTargetRange(state, actorId, targetId, rangeDefinition = {}) {
  if (!isRecord(state) || state.status !== 'active') {
    return { status: 'invalid', reason: 'battle_not_active' };
  }
  if (typeof actorId !== 'string' || !actorId.trim() ||
      typeof targetId !== 'string' || !targetId.trim()) {
    return { status: 'invalid', reason: 'actor_and_target_required' };
  }
  if (!isRecord(rangeDefinition) ||
      !Number.isFinite(rangeDefinition.maxDistance) ||
      rangeDefinition.maxDistance < 0) {
    return { status: 'invalid', reason: 'invalid_max_distance' };
  }
  const dimensions = rangeDefinition.dimensions ?? ['x', 'y'];
  const allowedDimensions = new Set(['x', 'y', 'elevation']);
  if (!Array.isArray(dimensions) || dimensions.length < 2 ||
      new Set(dimensions).size !== dimensions.length ||
      dimensions.some(axis => !allowedDimensions.has(axis))) {
    return { status: 'invalid', reason: 'invalid_distance_dimensions' };
  }
  const actor = state.participants.find(item => item.id === actorId);
  const target = state.participants.find(item => item.id === targetId);
  if (!actor || !target) return { status: 'invalid', reason: 'participant_not_in_battle' };
  if (!actor.position || !target.position) {
    return { status: 'invalid', reason: 'position_required' };
  }
  for (const axis of dimensions) {
    if (!Number.isFinite(actor.position[axis]) || !Number.isFinite(target.position[axis])) {
      return { status: 'invalid', reason: 'position_coordinate_required' };
    }
  }
  const distance = Math.sqrt(dimensions.reduce(
    (sum, axis) => sum + (target.position[axis] - actor.position[axis]) ** 2,
    0
  ));
  return {
    status: distance <= rangeDefinition.maxDistance ? 'ready' : 'failed',
    reason: distance <= rangeDefinition.maxDistance ? null : 'target_out_of_range',
    distance,
    maxDistance: rangeDefinition.maxDistance,
    dimensions: [...dimensions]
  };
}


/**
 * Evaluate a participant move using caller-supplied movement limits and optional field bounds.
 * Coordinates and distance remain abstract units; no speed or movement cost is inferred.
 */
export function evaluateParticipantMovement(
  state,
  participantId,
  destination,
  movementDefinition = {}
) {
  if (!isRecord(state) || state.status !== 'active') {
    return { status: 'invalid', reason: 'battle_not_active' };
  }
  if (typeof participantId !== 'string' || !participantId.trim()) {
    return { status: 'invalid', reason: 'participant_id_required' };
  }
  if (!isRecord(destination)) {
    return { status: 'invalid', reason: 'destination_must_be_object' };
  }
  if (!isRecord(movementDefinition) ||
      !Number.isFinite(movementDefinition.maxDistance) ||
      movementDefinition.maxDistance < 0) {
    return { status: 'invalid', reason: 'invalid_max_distance' };
  }

  const dimensions = movementDefinition.dimensions ?? ['x', 'y'];
  const allowedDimensions = new Set(['x', 'y', 'elevation']);
  if (!Array.isArray(dimensions) || dimensions.length < 2 ||
      new Set(dimensions).size !== dimensions.length ||
      dimensions.some(axis => !allowedDimensions.has(axis))) {
    return { status: 'invalid', reason: 'invalid_movement_dimensions' };
  }

  const participant = state.participants.find(item => item.id === participantId);
  if (!participant) return { status: 'invalid', reason: 'participant_not_in_battle' };
  if (participant.operationalStatus !== 'active') {
    return { status: 'failed', reason: 'participant_not_active' };
  }
  if (state.activeParticipantId && state.activeParticipantId !== participantId) {
    return { status: 'failed', reason: 'not_active_participant' };
  }
  if (!participant.position) return { status: 'invalid', reason: 'position_required' };

  for (const axis of dimensions) {
    if (!Number.isFinite(participant.position[axis]) ||
        !Number.isFinite(destination[axis])) {
      return { status: 'invalid', reason: 'position_coordinate_required' };
    }
  }

  const distance = Math.sqrt(dimensions.reduce(
    (sum, axis) => sum + (destination[axis] - participant.position[axis]) ** 2,
    0
  ));
  if (distance > movementDefinition.maxDistance) {
    return {
      status: 'failed',
      reason: 'movement_out_of_range',
      distance,
      maxDistance: movementDefinition.maxDistance,
      dimensions: [...dimensions]
    };
  }

  const bounds = movementDefinition.bounds;
  if (bounds != null) {
    if (!isRecord(bounds)) return { status: 'invalid', reason: 'invalid_field_bounds' };
    for (const axis of dimensions) {
      const axisBounds = bounds[axis];
      if (!isRecord(axisBounds) ||
          !Number.isFinite(axisBounds.min) ||
          !Number.isFinite(axisBounds.max) ||
          axisBounds.min > axisBounds.max) {
        return { status: 'invalid', reason: 'invalid_field_bounds' };
      }
      if (destination[axis] < axisBounds.min || destination[axis] > axisBounds.max) {
        return {
          status: 'failed',
          reason: 'destination_outside_field',
          axis,
          distance,
          maxDistance: movementDefinition.maxDistance,
          dimensions: [...dimensions]
        };
      }
    }
  }

  return {
    status: 'ready',
    reason: null,
    distance,
    maxDistance: movementDefinition.maxDistance,
    dimensions: [...dimensions],
    startPosition: { ...participant.position },
    endPosition: { ...destination }
  };
}

/** Apply a validated move immutably and record its explicit start and end positions. */
export function moveParticipant(
  state,
  participantId,
  destination,
  movementDefinition = {},
  timestamp = Date.now()
) {
  if (!Number.isFinite(timestamp)) throw new TypeError('timestamp must be a finite number');
  const evaluation = evaluateParticipantMovement(
    state, participantId, destination, movementDefinition
  );
  if (evaluation.status !== 'ready') {
    const error = new Error(`Participant movement is not ready: ${evaluation.reason}`);
    error.code = evaluation.reason;
    throw error;
  }

  const next = cloneState(state);
  const participant = next.participants.find(item => item.id === participantId);
  participant.position = { ...participant.position, ...destination };
  next.events.push({
    id: next.events.length + 1,
    type: 'participant_moved',
    participantId,
    startPosition: evaluation.startPosition,
    endPosition: { ...participant.position },
    distance: evaluation.distance,
    dimensions: [...evaluation.dimensions],
    timestamp
  });
  next.phase = 'movement_resolved';
  next.updatedAt = timestamp;
  return next;
}


/** Return true when a 2D segment touches or crosses an axis-aligned blocked area. */
function segmentIntersectsObstacle(start, end, obstacle) {
  let lower = 0;
  let upper = 1;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const clips = [
    [-dx, start.x - obstacle.minX],
    [dx, obstacle.maxX - start.x],
    [-dy, start.y - obstacle.minY],
    [dy, obstacle.maxY - start.y]
  ];
  for (const [p, q] of clips) {
    if (p === 0) {
      if (q < 0) return false;
      continue;
    }
    const ratio = q / p;
    if (p < 0) lower = Math.max(lower, ratio);
    else upper = Math.min(upper, ratio);
    if (lower > upper) return false;
  }
  return true;
}

/**
 * Evaluate a polyline route. Obstacles are caller-supplied 2D rectangles;
 * touching their edges counts as blocked. No grid, collision radius, or terrain
 * assumptions are made. Distance is the sum of all route segments.
 */
export function evaluateMovementPath(state, participantId, waypoints, movementDefinition = {}) {
  if (!isRecord(state) || state.status !== 'active') return { status: 'invalid', reason: 'battle_not_active' };
  if (typeof participantId !== 'string' || !participantId.trim()) return { status: 'invalid', reason: 'participant_id_required' };
  if (!Array.isArray(waypoints) || waypoints.length === 0 || waypoints.some(point => !isRecord(point))) {
    return { status: 'invalid', reason: 'waypoints_must_be_non_empty_object_array' };
  }
  if (!isRecord(movementDefinition) || !Number.isFinite(movementDefinition.maxDistance) || movementDefinition.maxDistance < 0) {
    return { status: 'invalid', reason: 'invalid_max_distance' };
  }
  const dimensions = movementDefinition.dimensions ?? ['x', 'y'];
  const allowedDimensions = new Set(['x', 'y', 'elevation']);
  if (!Array.isArray(dimensions) || dimensions.length < 2 ||
      new Set(dimensions).size !== dimensions.length ||
      dimensions.some(axis => !allowedDimensions.has(axis))) {
    return { status: 'invalid', reason: 'invalid_movement_dimensions' };
  }
  const participant = state.participants.find(item => item.id === participantId);
  if (!participant) return { status: 'invalid', reason: 'participant_not_in_battle' };
  if (participant.operationalStatus !== 'active') return { status: 'failed', reason: 'participant_not_active' };
  if (state.activeParticipantId && state.activeParticipantId !== participantId) {
    return { status: 'failed', reason: 'not_active_participant' };
  }
  if (!participant.position) return { status: 'invalid', reason: 'position_required' };

  const points = [participant.position, ...waypoints];
  for (const point of points) {
    for (const axis of dimensions) {
      if (!Number.isFinite(point[axis])) return { status: 'invalid', reason: 'position_coordinate_required' };
    }
  }

  const bounds = movementDefinition.bounds;
  if (bounds != null) {
    if (!isRecord(bounds)) return { status: 'invalid', reason: 'invalid_field_bounds' };
    for (const point of waypoints) {
      for (const axis of dimensions) {
        const axisBounds = bounds[axis];
        if (!isRecord(axisBounds) || !Number.isFinite(axisBounds.min) ||
            !Number.isFinite(axisBounds.max) || axisBounds.min > axisBounds.max) {
          return { status: 'invalid', reason: 'invalid_field_bounds' };
        }
        if (point[axis] < axisBounds.min || point[axis] > axisBounds.max) {
          return { status: 'failed', reason: 'destination_outside_field', axis };
        }
      }
    }
  }

  const obstacles = movementDefinition.obstacles ?? [];
  if (!Array.isArray(obstacles)) return { status: 'invalid', reason: 'obstacles_must_be_array' };
  for (const obstacle of obstacles) {
    if (!isRecord(obstacle) || !Number.isFinite(obstacle.minX) ||
        !Number.isFinite(obstacle.maxX) || !Number.isFinite(obstacle.minY) ||
        !Number.isFinite(obstacle.maxY) || obstacle.minX > obstacle.maxX ||
        obstacle.minY > obstacle.maxY) {
      return { status: 'invalid', reason: 'invalid_obstacle_bounds' };
    }
  }

  let distance = 0;
  for (let index = 1; index < points.length; index += 1) {
    const start = points[index - 1];
    const end = points[index];
    distance += Math.sqrt(dimensions.reduce(
      (sum, axis) => sum + (end[axis] - start[axis]) ** 2, 0
    ));
    const blocked = obstacles.find(obstacle => segmentIntersectsObstacle(start, end, obstacle));
    if (blocked) {
      return {
        status: 'failed',
        reason: 'path_blocked',
        obstacleId: blocked.id ?? null,
        segmentIndex: index - 1,
        distance,
        maxDistance: movementDefinition.maxDistance
      };
    }
  }
  if (distance > movementDefinition.maxDistance) {
    return { status: 'failed', reason: 'movement_out_of_range', distance, maxDistance: movementDefinition.maxDistance };
  }
  return {
    status: 'ready',
    reason: null,
    startPosition: { ...participant.position },
    endPosition: { ...waypoints[waypoints.length - 1] },
    waypoints: waypoints.map(point => ({ ...point })),
    distance,
    maxDistance: movementDefinition.maxDistance,
    dimensions: [...dimensions]
  };
}

/** Apply a validated multi-point route immutably and record its complete path. */
export function moveParticipantAlongPath(state, participantId, waypoints, movementDefinition = {}, timestamp = Date.now()) {
  if (!Number.isFinite(timestamp)) throw new TypeError('timestamp must be a finite number');
  const evaluation = evaluateMovementPath(state, participantId, waypoints, movementDefinition);
  if (evaluation.status !== 'ready') {
    const error = new Error(`Participant path is not ready: ${evaluation.reason}`);
    error.code = evaluation.reason;
    throw error;
  }
  const next = cloneState(state);
  const participant = next.participants.find(item => item.id === participantId);
  participant.position = { ...participant.position, ...evaluation.endPosition };
  next.events.push({
    id: next.events.length + 1,
    type: 'participant_moved_along_path',
    participantId,
    startPosition: evaluation.startPosition,
    endPosition: { ...participant.position },
    waypoints: evaluation.waypoints.map(point => ({ ...point })),
    distance: evaluation.distance,
    dimensions: [...evaluation.dimensions],
    timestamp
  });
  next.phase = 'movement_resolved';
  next.updatedAt = timestamp;
  return next;
}


const ACTION_REQUIREMENTS = new Set([
  'actor_active',
  'target_exists',
  'target_active',
  'target_is_opponent'
]);

/**
 * Check whether an action is eligible to proceed.
 * "ready" means checks passed; it does not mean combat effects were applied.
 */
export function evaluateBattleAction(state, action, definition = {}) {
  const base = validateBattleAction(state, action);
  if (!base.valid) return { status: 'invalid', reason: base.reason, checks: [] };
  if (!isRecord(definition)) {
    return { status: 'invalid', reason: 'definition_must_be_object', checks: [] };
  }
  if (definition.type != null &&
      (typeof definition.type !== 'string' || definition.type !== action.type)) {
    return { status: 'invalid', reason: 'action_type_mismatch', checks: [] };
  }

  const targetPolicy = definition.targetPolicy ?? 'optional';
  if (!['none', 'optional', 'required'].includes(targetPolicy)) {
    return { status: 'invalid', reason: 'invalid_target_policy', checks: [] };
  }
  const targetId = action.targetId ?? null;
  if (targetPolicy === 'required' && !targetId) {
    return { status: 'invalid', reason: 'target_required', checks: [] };
  }
  if (targetPolicy === 'none' && targetId) {
    return { status: 'invalid', reason: 'target_not_allowed', checks: [] };
  }

  const actor = state.participants.find(item => item.id === action.actorId);
  const target = targetId
    ? state.participants.find(item => item.id === targetId)
    : null;
  if (targetId && !target) {
    return { status: 'invalid', reason: 'target_not_in_battle', checks: [] };
  }

  let lineOfSightCheck = null;
  if (definition.lineOfSight != null) {
    if (!targetId) return { status: 'invalid', reason: 'line_of_sight_requires_target', checks: [] };
    lineOfSightCheck = evaluateLineOfSight(state, action.actorId, targetId, definition.lineOfSight);
    if (lineOfSightCheck.status !== 'clear') {
      return {
        status: lineOfSightCheck.status === 'blocked' ? 'failed' : 'invalid',
        reason: lineOfSightCheck.reason,
        checks: [],
        lineOfSight: lineOfSightCheck
      };
    }
  }

  let rangeCheck = null;
  if (definition.range != null) {
    if (!targetId) return { status: 'invalid', reason: 'range_requires_target', checks: [] };
    rangeCheck = evaluateTargetRange(state, action.actorId, targetId, definition.range);
    if (rangeCheck.status !== 'ready') {
      return { status: rangeCheck.status, reason: rangeCheck.reason, checks: [], range: rangeCheck };
    }
  }

  const requirements = definition.requirements ?? [];
  if (!Array.isArray(requirements) ||
      requirements.some(requirement => typeof requirement !== 'string')) {
    return { status: 'invalid', reason: 'requirements_must_be_string_array', checks: [] };
  }

  const checks = [];
  for (const requirement of requirements) {
    if (!ACTION_REQUIREMENTS.has(requirement)) {
      return { status: 'invalid', reason: 'unknown_requirement', checks };
    }
    let passed = false;
    if (requirement === 'actor_active') passed = actor.operationalStatus === 'active';
    if (requirement === 'target_exists') passed = Boolean(target);
    if (requirement === 'target_active') passed = Boolean(target && target.operationalStatus === 'active');
    if (requirement === 'target_is_opponent') passed = Boolean(target && target.team !== actor.team);
    checks.push({ requirement, passed });
  }

  const failed = checks.find(check => !check.passed);
  if (failed) {
    return {
      status: 'failed',
      reason: `requirement_failed:${failed.requirement}`,
      checks
    };
  }
  return { status: 'ready', reason: null, checks, ...(rangeCheck ? { range: rangeCheck } : {}), ...(lineOfSightCheck ? { lineOfSight: lineOfSightCheck } : {}) };
}


const EFFECT_PARTICIPANT_FIELDS = new Set(['body', 'soul', 'aperture', 'knowledge']);
const EFFECT_TYPES = new Set(['set_participant_field', 'set_environment_field', 'apply_participant_status', 'remove_participant_status']);

const STATUS_CATEGORIES = new Set(['gu_effect', 'injury', 'movement_restriction', 'protection', 'other']);

function validateStatusCategory(category) {
  return typeof category === 'string' && STATUS_CATEGORIES.has(category);
}

function validateEffect(effect, state) {
  if (!isRecord(effect) || !EFFECT_TYPES.has(effect.type)) return 'unsupported_effect';
  if (effect.type === 'apply_participant_status' || effect.type === 'remove_participant_status') {
    if (typeof effect.participantId !== 'string' ||
        !state.participants.some(item => item.id === effect.participantId)) return 'effect_participant_not_found';
    if (typeof effect.statusInstanceId !== 'string' || !effect.statusInstanceId.trim()) return 'invalid_status_instance_id';
    if (effect.category != null && !validateStatusCategory(effect.category)) return 'invalid_status_category';
    if (effect.source != null && (!isRecord(effect.source) ||
        !['gu', 'item', 'battle_action', 'environment', 'other'].includes(effect.source.type) ||
        typeof effect.source.id !== 'string' || !effect.source.id.trim())) return 'invalid_status_source';
    return null;
  }
  if (typeof effect.field !== 'string' || !/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(effect.field)) return 'invalid_effect_field';
  if (effect.value !== null &&
      !['string', 'boolean', 'number'].includes(typeof effect.value)) return 'invalid_effect_value';
  if (typeof effect.value === 'number' && !Number.isFinite(effect.value)) return 'invalid_effect_value';
  if (effect.type === 'set_participant_field') {
    if (!EFFECT_PARTICIPANT_FIELDS.has(effect.section)) return 'invalid_participant_section';
    if (typeof effect.participantId !== 'string' ||
        !state.participants.some(item => item.id === effect.participantId)) return 'effect_participant_not_found';
  }
  return null;
}

/** Validate every effect before applying any of them. Effects are declarative data, never callbacks. */
export function validateBattleEffects(state, effects) {
  if (!isRecord(state) || state.status !== 'active') return { valid: false, reason: 'battle_not_active' };
  if (!Array.isArray(effects)) return { valid: false, reason: 'effects_must_be_array' };
  const statusSnapshot = new Map(state.participants.map(participant => [
    participant.id, {
      statuses: [...(participant.statuses ?? [])],
      sources: (participant.statusSources ?? []).map(source => ({ ...source })),
      categories: { ...(participant.statusCategories ?? {}) }
    }
  ]));
  for (let index = 0; index < effects.length; index += 1) {
    const effect = effects[index];
    const reason = validateEffect(effect, state);
    if (reason) return { valid: false, reason, index };
    if (effect.type === 'apply_participant_status' || effect.type === 'remove_participant_status') {
      const snapshot = statusSnapshot.get(effect.participantId);
      const present = snapshot.statuses.includes(effect.statusInstanceId);
      if (effect.type === 'apply_participant_status' && present) {
        return { valid: false, reason: 'status_instance_already_present', index };
      }
      if (effect.type === 'remove_participant_status' && !present) {
        return { valid: false, reason: 'status_instance_not_present', index };
      }
      if (effect.type === 'remove_participant_status' && effect.source) {
        const recorded = snapshot.sources.find(source => source.statusInstanceId === effect.statusInstanceId);
        if (!recorded || recorded.type !== effect.source.type || recorded.id !== effect.source.id) {
          return { valid: false, reason: 'status_source_mismatch', index };
        }
      }
      if (effect.type === 'apply_participant_status') {
        snapshot.statuses.push(effect.statusInstanceId);
        if (effect.category) snapshot.categories[effect.statusInstanceId] = effect.category;
        if (effect.source) snapshot.sources.push({
          statusInstanceId: effect.statusInstanceId, type: effect.source.type, id: effect.source.id
        });
      } else {
        snapshot.statuses = snapshot.statuses.filter(id => id !== effect.statusInstanceId);
        snapshot.sources = snapshot.sources.filter(source => source.statusInstanceId !== effect.statusInstanceId);
        delete snapshot.categories[effect.statusInstanceId];
      }
    }
  }
  return { valid: true, reason: null };
}

/** Apply a validated effect batch atomically to a new state; no combat formulas or stats are inferred. */
export function applyBattleEffects(state, effects, timestamp = Date.now()) {
  if (!Number.isFinite(timestamp)) throw new TypeError('timestamp must be finite');
  const validation = validateBattleEffects(state, effects);
  if (!validation.valid) {
    const error = new Error(`Invalid battle effects: ${validation.reason}`);
    error.code = validation.reason;
    error.index = validation.index;
    throw error;
  }
  const next = cloneState(state);
  for (const effect of effects) {
    if (effect.type === 'set_participant_field') {
      const participant = next.participants.find(item => item.id === effect.participantId);
      participant[effect.section] = { ...(participant[effect.section] ?? {}), [effect.field]: effect.value };
    } else if (effect.type === 'set_environment_field') {
      next.environment[effect.field] = effect.value;
    } else if (effect.type === 'apply_participant_status') {
      const participant = next.participants.find(item => item.id === effect.participantId);
      participant.statuses ??= [];
      participant.statuses.push(effect.statusInstanceId);
      if (effect.category) {
        participant.statusCategories ??= {};
        participant.statusCategories[effect.statusInstanceId] = effect.category;
      }
      if (effect.source) {
        participant.statusSources ??= [];
        participant.statusSources.push({
          statusInstanceId: effect.statusInstanceId, type: effect.source.type, id: effect.source.id
        });
      }
      next.events.push({
        id: next.events.length + 1, type: 'participant_status_applied',
        participantId: effect.participantId, statusInstanceId: effect.statusInstanceId,
        source: effect.source ? { ...effect.source } : null,
        category: effect.category ?? null, timestamp
      });
    } else if (effect.type === 'remove_participant_status') {
      const participant = next.participants.find(item => item.id === effect.participantId);
      const recordedSource = (participant.statusSources ?? [])
        .find(source => source.statusInstanceId === effect.statusInstanceId);
      const recordedCategory = participant.statusCategories?.[effect.statusInstanceId] ?? null;
      participant.statuses = (participant.statuses ?? []).filter(id => id !== effect.statusInstanceId);
      participant.statusSources = (participant.statusSources ?? [])
        .filter(source => source.statusInstanceId !== effect.statusInstanceId);
      if (participant.statusCategories) delete participant.statusCategories[effect.statusInstanceId];
      next.events.push({
        id: next.events.length + 1, type: 'participant_status_removed',
        participantId: effect.participantId, statusInstanceId: effect.statusInstanceId,
        source: recordedSource ? { type: recordedSource.type, id: recordedSource.id } : null,
        category: recordedCategory, timestamp
      });
    }
  }
  return next;
}

/**
 * Record an explicit action outcome after eligibility checks.
 * Supported effects are validated and applied atomically on success only.
 */
export function resolveBattleAction(
  state,
  action,
  outcome,
  definition = {},
  timestamp = Date.now()
) {
  const evaluation = evaluateBattleAction(state, action, definition);
  if (evaluation.status !== 'ready') {
    const error = new Error(`Battle action is not ready: ${evaluation.reason}`);
    error.code = evaluation.reason;
    throw error;
  }
  if (!isRecord(outcome) || !['success', 'failure'].includes(outcome.status)) {
    throw new TypeError('outcome.status must be success or failure');
  }
  if (outcome.status === 'failure' && outcome.effects != null) {
    throw new TypeError('failed actions cannot declare applied effects');
  }
  if (!Number.isFinite(timestamp)) {
    throw new TypeError('timestamp must be a finite number');
  }
  if (outcome.effects != null && !Array.isArray(outcome.effects)) {
    throw new TypeError('outcome.effects must be an array');
  }
  const effects = outcome.status === 'success' ? (outcome.effects ?? []) : [];
  const next = applyBattleEffects(state, effects, timestamp);
  next.events.push({
    id: next.events.length + 1,
    type: 'action_resolved',
    actorId: action.actorId,
    actionType: action.type,
    targetId: action.targetId ?? null,
    status: outcome.status,
    reason: outcome.reason ?? null,
    checks: evaluation.checks,
    effects: effects.map(effect => ({ ...effect })),
    timestamp
  });
  next.phase = 'action_resolved';
  next.updatedAt = timestamp;
  return next;
}


/**
 * Reserve resource costs without subtracting balances.
 * Available balance = current balance minus all active reservations.
 */
export function reserveActionCosts(state, reservationId, actorId, costs, timestamp = Date.now()) {
  if (!isRecord(state) || state.status !== 'active') throw new Error('Only an active battle can reserve costs');
  if (typeof reservationId !== 'string' || !reservationId.trim()) throw new TypeError('reservationId is required');
  if (typeof actorId !== 'string' || !actorId.trim()) throw new TypeError('actorId is required');
  if (!isRecord(costs) || Object.keys(costs).length === 0) throw new TypeError('costs must be a non-empty object');
  if (!Number.isFinite(timestamp)) throw new TypeError('timestamp must be finite');
  if ((state.reservations ?? []).some(item => item.id === reservationId)) throw new Error('reservation id already exists');

  const actor = state.participants.find(item => item.id === actorId);
  if (!actor) throw new Error('Actor is not in this battle');
  if (actor.operationalStatus !== 'active') throw new Error('Actor is not active');

  const normalizedCosts = {};
  for (const [resource, amount] of Object.entries(costs)) {
    if (!resource.trim() || !Number.isFinite(amount) || amount < 0) {
      throw new TypeError('costs must contain non-negative finite amounts');
    }
    const reserved = (state.reservations ?? [])
      .filter(item => item.actorId === actorId && item.status === 'reserved')
      .reduce((sum, item) => sum + (item.costs[resource] ?? 0), 0);
    const balance = actor.resources?.[resource] ?? 0;
    if (balance - reserved < amount) {
      const error = new Error(`Insufficient resource: ${resource}`);
      error.code = 'insufficient_resource';
      throw error;
    }
    normalizedCosts[resource] = amount;
  }

  const next = cloneState(state);
  next.reservations.push({
    id: reservationId,
    actorId,
    costs: normalizedCosts,
    status: 'reserved',
    createdAt: timestamp
  });
  next.events.push({
    id: next.events.length + 1,
    type: 'action_cost_reserved',
    reservationId,
    actorId,
    costs: { ...normalizedCosts },
    timestamp
  });
  next.updatedAt = timestamp;
  return next;
}

/** Commit a reservation once, subtracting its balances exactly once. */
export function commitActionCosts(state, reservationId, timestamp = Date.now()) {
  if (!isRecord(state) || state.status !== 'active') throw new Error('Only an active battle can commit costs');
  if (!Number.isFinite(timestamp)) throw new TypeError('timestamp must be finite');
  const index = (state.reservations ?? []).findIndex(item => item.id === reservationId);
  if (index < 0) throw new Error('Reservation not found');
  if (state.reservations[index].status !== 'reserved') throw new Error('Reservation is not active');

  const next = cloneState(state);
  const reservation = next.reservations[index];
  const actor = next.participants.find(item => item.id === reservation.actorId);
  if (!actor) throw new Error('Reservation actor is not in this battle');
  for (const [resource, amount] of Object.entries(reservation.costs)) {
    const balance = actor.resources?.[resource] ?? 0;
    if (balance < amount) throw new Error(`Resource balance changed before commit: ${resource}`);
  }
  for (const [resource, amount] of Object.entries(reservation.costs)) {
    actor.resources[resource] = (actor.resources[resource] ?? 0) - amount;
  }
  reservation.status = 'committed';
  reservation.settledAt = timestamp;
  next.events.push({
    id: next.events.length + 1,
    type: 'action_cost_committed',
    reservationId,
    actorId: reservation.actorId,
    costs: { ...reservation.costs },
    timestamp
  });
  next.updatedAt = timestamp;
  return next;
}

/** Release a reservation without changing resource balances. */
export function releaseActionCosts(state, reservationId, reason = 'cancelled', timestamp = Date.now()) {
  if (!isRecord(state) || state.status !== 'active') throw new Error('Only an active battle can release costs');
  if (!Number.isFinite(timestamp)) throw new TypeError('timestamp must be finite');
  if (typeof reason !== 'string' || !reason.trim()) throw new TypeError('release reason is required');
  const index = (state.reservations ?? []).findIndex(item => item.id === reservationId);
  if (index < 0) throw new Error('Reservation not found');
  if (state.reservations[index].status !== 'reserved') throw new Error('Reservation is not active');

  const next = cloneState(state);
  const reservation = next.reservations[index];
  reservation.status = 'released';
  reservation.reason = reason;
  reservation.settledAt = timestamp;
  next.events.push({
    id: next.events.length + 1,
    type: 'action_cost_released',
    reservationId,
    actorId: reservation.actorId,
    reason,
    timestamp
  });
  next.updatedAt = timestamp;
  return next;
}

/**
 * Build a deterministic initiative order from caller-supplied values.
 * Higher values act first; equal values retain their original participant order.
 * No initiative stats, bonuses, random rolls, or automatic turn progression are inferred.
 */
export function evaluateInitiativeOrder(state, initiativeByParticipant = {}) {
  if (!isRecord(state) || state.status !== 'active') {
    return { status: 'invalid', reason: 'battle_not_active' };
  }
  if (!isRecord(initiativeByParticipant)) {
    return { status: 'invalid', reason: 'initiative_values_must_be_object' };
  }
  const participantIds = new Set(state.participants.map(item => item.id));
  for (const id of Object.keys(initiativeByParticipant)) {
    if (!participantIds.has(id)) {
      return { status: 'invalid', reason: 'initiative_for_unknown_participant' };
    }
    if (!Number.isFinite(initiativeByParticipant[id])) {
      return { status: 'invalid', reason: 'initiative_value_must_be_finite' };
    }
  }
  const eligible = state.participants
    .map((participant, originalIndex) => ({ participant, originalIndex }))
    .filter(({ participant }) => participant.operationalStatus === 'active');
  for (const { participant } of eligible) {
    if (!Object.hasOwn(initiativeByParticipant, participant.id)) {
      return { status: 'invalid', reason: 'initiative_value_required' };
    }
  }
  const order = eligible
    .map(({ participant, originalIndex }) => ({
      participantId: participant.id,
      initiative: initiativeByParticipant[participant.id],
      originalIndex
    }))
    .sort((a, b) => b.initiative - a.initiative || a.originalIndex - b.originalIndex)
    .map(({ participantId, initiative }, index) => ({
      position: index + 1,
      participantId,
      initiative
    }));
  return { status: 'ready', order };
}

/**
 * Create a round-based queue from the initiative order.
 * The initial roster is a snapshot: participants not active at creation are omitted.
 */
export function createTurnQueue(state, initiativeByParticipant = {}) {
  const evaluated = evaluateInitiativeOrder(state, initiativeByParticipant);
  if (evaluated.status !== 'ready') return evaluated;
  return {
    status: 'ready',
    queue: {
      round: 1,
      order: evaluated.order.map(item => item.participantId),
      completed: [],
      activeParticipantId: null
    }
  };
}

/**
 * Start the next queued participant. Inactive participants are skipped.
 * When every active roster member has acted, the queue rolls into the next round.
 */
export function beginNextQueuedTurn(state, queue, timestamp = Date.now()) {
  if (!isRecord(state) || state.status !== 'active') {
    return { status: 'invalid', reason: 'battle_not_active' };
  }
  if (!isRecord(queue) || !Number.isInteger(queue.round) || queue.round < 1 ||
      !Array.isArray(queue.order) || !Array.isArray(queue.completed) ||
      !(queue.activeParticipantId === null || typeof queue.activeParticipantId === 'string')) {
    return { status: 'invalid', reason: 'invalid_turn_queue' };
  }
  if (!Number.isFinite(timestamp)) return { status: 'invalid', reason: 'invalid_timestamp' };
  if (state.activeParticipantId !== null || queue.activeParticipantId !== null) {
    return { status: 'invalid', reason: 'previous_turn_not_ended' };
  }
  const knownIds = new Set(state.participants.map(item => item.id));
  if (queue.order.some(id => typeof id !== 'string' || !knownIds.has(id)) ||
      new Set(queue.order).size !== queue.order.length ||
      queue.completed.some(id => !queue.order.includes(id)) ||
      new Set(queue.completed).size !== queue.completed.length) {
    return { status: 'invalid', reason: 'invalid_turn_queue_members' };
  }
  const roster = queue.order.map(id => state.participants.find(item => item.id === id));
  if (!roster.some(item => item.operationalStatus === 'active')) {
    return { status: 'complete', reason: 'no_active_participants', queue: { ...queue } };
  }
  let nextQueue = { ...queue, order: [...queue.order], completed: [...queue.completed] };
  if (nextQueue.completed.length === nextQueue.order.length) {
    nextQueue.round += 1;
    nextQueue.completed = [];
  }
  for (const id of nextQueue.order) {
    if (nextQueue.completed.includes(id)) continue;
    const participant = state.participants.find(item => item.id === id);
    if (participant.operationalStatus !== 'active') {
      nextQueue.completed.push(id);
      continue;
    }
    const nextState = beginParticipantTurn(state, id, timestamp);
    nextQueue.activeParticipantId = id;
    return { status: 'ready', participantId: id, state: nextState, queue: nextQueue };
  }
  if (!roster.some(item => item.operationalStatus === 'active')) {
    return { status: 'complete', reason: 'no_active_participants', queue: nextQueue };
  }
  // All remaining active participants already acted: begin a fresh round.
  nextQueue.round += 1;
  nextQueue.completed = [];
  return beginNextQueuedTurn(state, nextQueue, timestamp);
}

/** End the active queued turn and mark that participant complete for this round. */
export function endQueuedParticipantTurn(state, queue, participantId, timestamp = Date.now()) {
  if (!isRecord(queue) || queue.activeParticipantId !== participantId ||
      !Array.isArray(queue.order) || !Array.isArray(queue.completed) ||
      !queue.order.includes(participantId) || queue.completed.includes(participantId)) {
    return { status: 'invalid', reason: 'participant_does_not_own_queued_turn' };
  }
  if (state.activeParticipantId !== participantId) {
    return { status: 'invalid', reason: 'participant_does_not_own_active_turn' };
  }
  const nextState = endParticipantTurn(state, participantId, timestamp);
  const nextQueue = {
    ...queue,
    completed: [...queue.completed, participantId],
    activeParticipantId: null
  };
  return { status: 'ready', state: nextState, queue: nextQueue };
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

/**
 * Check whether a Gu activation may proceed.
 * Gu ownership is read from the actor's Gu-id inventory. Costs are checked against
 * balances minus active reservations, but are not reserved or spent here.
 * The caller may pass the returned costs to reserveActionCosts after confirmation.
 */
export function evaluateGuActivation(state, { actorId, guId } = {}, definition = {}) {
  const base = validateBattleAction(state, { type: 'activate_gu', actorId });
  if (!base.valid) return { status: 'invalid', reason: base.reason, checks: [] };
  if (!isRecord(definition)) return { status: 'invalid', reason: 'definition_must_be_object', checks: [] };
  if (typeof guId !== 'string' || !guId.trim()) return { status: 'invalid', reason: 'gu_id_required', checks: [] };
  if (definition.id != null && definition.id !== guId) return { status: 'invalid', reason: 'gu_definition_mismatch', checks: [] };

  const actor = state.participants.find(item => item.id === actorId);
  const costs = definition.activationCosts ?? {};
  if (!isRecord(costs)) return { status: 'invalid', reason: 'activation_costs_must_be_object', checks: [] };
  const guOwned = Array.isArray(actor.gu) && actor.gu.includes(guId);
  const guStatus = actor.guAvailability?.[guId] ?? 'available';
  const checks = [
    { requirement: 'actor_active', passed: actor.operationalStatus === 'active' },
    { requirement: 'gu_owned', passed: guOwned },
    { requirement: 'gu_available', passed: guOwned && guStatus === 'available' }
  ];
  for (const [resource, amount] of Object.entries(costs)) {
    if (!resource.trim() || !Number.isFinite(amount) || amount < 0) {
      return { status: 'invalid', reason: 'invalid_activation_costs', checks };
    }
    const reserved = (state.reservations ?? [])
      .filter(item => item.actorId === actorId && item.status === 'reserved')
      .reduce((sum, item) => sum + (item.costs[resource] ?? 0), 0);
    const balance = actor.resources?.[resource] ?? 0;
    checks.push({ requirement: `resource_available:${resource}`, passed: balance - reserved >= amount });
  }
  const failed = checks.find(check => !check.passed);
  if (failed) {
    return { status: 'failed', reason: `requirement_failed:${failed.requirement}`, checks, costs: { ...costs } };
  }
  return { status: 'ready', reason: null, checks, costs: { ...costs } };
}

/**
 * Set an owned Gu's availability explicitly.
 * No automatic timer or recovery rule is inferred; callers decide when it becomes available again.
 */
export function setGuAvailability(state, participantId, guId, status, reason = null, timestamp = Date.now()) {
  if (!isRecord(state) || state.status !== 'active') throw new Error('Only an active battle can change Gu availability');
  if (!['available', 'temporarily_unavailable'].includes(status)) {
    throw new TypeError('Gu status must be available or temporarily_unavailable');
  }
  if (typeof participantId !== 'string' || !participantId.trim()) throw new TypeError('participantId is required');
  if (typeof guId !== 'string' || !guId.trim()) throw new TypeError('guId is required');
  if (reason != null && (typeof reason !== 'string' || !reason.trim())) throw new TypeError('reason must be a non-empty string or null');
  if (!Number.isFinite(timestamp)) throw new TypeError('timestamp must be finite');
  const source = state.participants.find(item => item.id === participantId);
  if (!source) throw new Error('Participant is not in this battle');
  if (!Array.isArray(source.gu) || !source.gu.includes(guId)) throw new Error('Participant does not own this Gu');

  const next = cloneState(state);
  const participant = next.participants.find(item => item.id === participantId);
  participant.guAvailability = { ...(participant.guAvailability ?? {}), [guId]: status };
  next.events.push({
    id: next.events.length + 1,
    type: 'gu_availability_changed',
    participantId,
    guId,
    status,
    reason,
    timestamp
  });
  next.updatedAt = timestamp;
  return next;
}


/**
 * Evaluate one supported command through a single turn-owned entry point.
 * This is an eligibility dispatcher only: it does not spend costs, apply effects,
 * move participants, or end turns. Call the corresponding existing resolver
 * after the caller accepts the ready result.
 *
 * action.kind: battle_action | movement | movement_path | gu_activation | end_turn.
 * Item use is intentionally rejected until an item inventory/consumption model exists.
 */

/**
 * Check that an active participant owns enough copies of an item.
 * Inventory entries are stacks keyed by item id; no item effects are inferred.
 */
export function evaluateItemUse(state, { actorId, itemId, quantity = 1 } = {}) {
  const base = validateBattleAction(state, { type: 'use_item', actorId });
  if (!base.valid) return { status: 'invalid', reason: base.reason, checks: [] };
  if (typeof itemId !== 'string' || !itemId.trim()) {
    return { status: 'invalid', reason: 'item_id_required', checks: [] };
  }
  if (!Number.isSafeInteger(quantity) || quantity < 1) {
    return { status: 'invalid', reason: 'item_quantity_must_be_positive_integer', checks: [] };
  }
  const actor = state.participants.find(item => item.id === actorId);
  const stack = (actor.items ?? []).find(item => item.id === itemId);
  const available = stack?.quantity ?? 0;
  const checks = [{ requirement: 'item_owned_and_available', passed: available >= quantity }];
  if (available < quantity) {
    return { status: 'failed', reason: 'item_not_owned_or_insufficient_quantity', checks, itemId, quantity, available };
  }
  return { status: 'ready', reason: null, checks, itemId, quantity, available };
}

/**
 * Consume a caller-confirmed quantity of an owned item.
 * This operation only changes inventory and records an event; it applies no item effects.
 */
export function consumeBattleItem(state, actorId, itemId, quantity = 1, timestamp = Date.now()) {
  if (!isRecord(state) || state.status !== 'active') throw new Error('Only an active battle can consume items');
  if (typeof actorId !== 'string' || !actorId.trim()) throw new TypeError('actorId is required');
  if (state.activeParticipantId !== actorId) throw new Error('Only the active participant can use an item');
  if (!Number.isSafeInteger(quantity) || quantity < 1) throw new TypeError('quantity must be a positive integer');
  if (typeof itemId !== 'string' || !itemId.trim()) throw new TypeError('itemId is required');
  if (!Number.isFinite(timestamp)) throw new TypeError('timestamp must be finite');
  const evaluation = evaluateItemUse(state, { actorId, itemId, quantity });
  if (evaluation.status !== 'ready') {
    const error = new Error(`Item use is not ready: ${evaluation.reason}`);
    error.code = evaluation.reason;
    throw error;
  }
  const next = cloneState(state);
  const actor = next.participants.find(item => item.id === actorId);
  const stack = actor.items.find(item => item.id === itemId);
  const remaining = stack.quantity - quantity;
  if (remaining === 0) actor.items = actor.items.filter(item => item.id !== itemId);
  else stack.quantity = remaining;
  next.events.push({
    id: next.events.length + 1,
    type: 'battle_item_consumed',
    actorId,
    itemId,
    quantity,
    remaining,
    timestamp
  });
  next.phase = 'item_consumed';
  next.updatedAt = timestamp;
  return next;
}


/**
 * Resolve a confirmed item use atomically: validate its declared effects,
 * apply those effects, consume the requested quantity, and record the result.
 * This function defines no item-specific effects or failure-consumption rule.
 */
export function resolveBattleItemUse(
  state,
  action,
  definition = {},
  timestamp = Date.now()
) {
  const evaluation = evaluateItemUse(state, action);
  if (evaluation.status !== 'ready') {
    const error = new Error(`Item use is not ready: ${evaluation.reason}`);
    error.code = evaluation.reason;
    throw error;
  }
  if (!isRecord(definition)) throw new TypeError('item definition must be an object');
  if (definition.id != null && definition.id !== action.itemId) {
    throw new TypeError('item definition does not match item id');
  }
  if (!Array.isArray(definition.effects ?? [])) {
    throw new TypeError('item effects must be an array');
  }
  if (!Number.isFinite(timestamp)) throw new TypeError('timestamp must be finite');

  const effects = definition.effects ?? [];
  const validation = validateBattleEffects(state, effects);
  if (!validation.valid) {
    const error = new Error(`Invalid item effects: ${validation.reason}`);
    error.code = validation.reason;
    error.index = validation.index;
    throw error;
  }

  const effected = applyBattleEffects(state, effects, timestamp);
  const consumed = consumeBattleItem(
    effected,
    action.actorId,
    action.itemId,
    action.quantity ?? 1,
    timestamp
  );
  consumed.events.push({
    id: consumed.events.length + 1,
    type: 'battle_item_use_resolved',
    actorId: action.actorId,
    itemId: action.itemId,
    quantity: action.quantity ?? 1,
    effects: effects.map(effect => ({ ...effect })),
    timestamp
  });
  consumed.phase = 'item_use_resolved';
  consumed.updatedAt = timestamp;
  return consumed;
}
/** Return copied records for a participant's currently active status instances. */
export function getParticipantStatuses(state, participantId) {
  if (!isRecord(state) || !Array.isArray(state.participants)) {
    throw new TypeError('state must contain a participants array');
  }
  if (typeof participantId !== 'string' || !participantId.trim()) {
    throw new TypeError('participantId is required');
  }
  const participant = state.participants.find(item => item.id === participantId);
  if (!participant) throw new RangeError('participant not found');
  const sources = new Map((participant.statusSources ?? []).map(source => [
    source.statusInstanceId, source
  ]));
  return (participant.statuses ?? []).map(statusInstanceId => {
    const source = sources.get(statusInstanceId);
    return {
      statusInstanceId,
      category: participant.statusCategories?.[statusInstanceId] ?? null,
      source: source ? { type: source.type, id: source.id } : null
    };
  });
}

/** Summarize active statuses by descriptive category without changing battle state. */
export function summarizeParticipantStatuses(state, participantId) {
  const statuses = getParticipantStatuses(state, participantId);
  const byCategory = {};
  const groups = {};
  for (const status of statuses) {
    const category = status.category ?? 'uncategorized';
    byCategory[category] = (byCategory[category] ?? 0) + 1;
    (groups[category] ??= []).push({
      ...status,
      source: status.source ? { ...status.source } : null
    });
  }
  return {
    participantId,
    total: statuses.length,
    byCategory,
    groups
  };
}

/** Return a read-only copy of recorded status lifecycle events, optionally filtered. */
export function getParticipantStatusHistory(state, filters = {}) {
  if (!isRecord(state) || !Array.isArray(state.events)) {
    throw new TypeError('state must contain an events array');
  }
  if (!isRecord(filters)) throw new TypeError('filters must be an object');
  if (filters.category != null && !validateStatusCategory(filters.category)) {
    throw new TypeError('filters.category must be a supported status category');
  }
  for (const field of ['participantId', 'statusInstanceId']) {
    if (filters[field] != null &&
        (typeof filters[field] !== 'string' || !filters[field].trim())) {
      throw new TypeError(`filters.${field} must be a non-empty string`);
    }
  }
  return state.events
    .filter(event =>
      ['participant_status_applied', 'participant_status_removed'].includes(event.type) &&
      (filters.participantId == null || event.participantId === filters.participantId) &&
      (filters.statusInstanceId == null || event.statusInstanceId === filters.statusInstanceId) &&
      (filters.category == null || event.category === filters.category)
    )
    .map(event => ({ ...event, source: event.source ? { ...event.source } : null }));
}


/**
 * Read-only check for adding or removing an opaque status instance.
 * Status IDs carry identity only; this layer assigns no duration or gameplay effect.
 */
export function evaluateStatusChange(state, participantId, statusInstanceId, operation) {
  if (!isRecord(state) || state.status !== 'active') {
    return { status: 'invalid', reason: 'battle_not_active' };
  }
  if (typeof participantId !== 'string' || !participantId.trim()) {
    return { status: 'invalid', reason: 'participant_id_required' };
  }
  if (typeof statusInstanceId !== 'string' || !statusInstanceId.trim()) {
    return { status: 'invalid', reason: 'status_instance_id_required' };
  }
  if (!['apply', 'remove'].includes(operation)) {
    return { status: 'invalid', reason: 'unsupported_status_operation' };
  }
  const participant = state.participants.find(item => item.id === participantId);
  if (!participant) return { status: 'invalid', reason: 'participant_not_found' };
  const statuses = participant.statuses ?? [];
  const present = statuses.includes(statusInstanceId);
  if (operation === 'apply' && present) {
    return { status: 'failed', reason: 'status_instance_already_present' };
  }
  if (operation === 'remove' && !present) {
    return { status: 'failed', reason: 'status_instance_not_present' };
  }
  return { status: 'ready', participantId, statusInstanceId, operation };
}

function validateStatusSource(source) {
  if (source == null) return null;
  if (!isRecord(source) || !['gu', 'item', 'battle_action', 'environment', 'other'].includes(source.type) ||
      typeof source.id !== 'string' || !source.id.trim()) {
    throw new TypeError('status source requires a supported type and non-empty id');
  }
  return { type: source.type, id: source.id };
}

function changeParticipantStatus(state, participantId, statusInstanceId, operation, timestamp, source, category) {
  if (!Number.isFinite(timestamp)) throw new TypeError('timestamp must be finite');
  const normalizedSource = validateStatusSource(source);
  if (category != null && !validateStatusCategory(category)) throw new TypeError('unsupported status category');
  const evaluation = evaluateStatusChange(state, participantId, statusInstanceId, operation);
  if (evaluation.status !== 'ready') {
    const error = new Error(`Status change is not ready: ${evaluation.reason}`);
    error.code = evaluation.reason;
    throw error;
  }
  const next = cloneState(state);
  const participant = next.participants.find(item => item.id === participantId);
  participant.statuses ??= [];
  const previousCategory = participant.statusCategories?.[statusInstanceId] ?? null;
  if (operation === 'apply') {
    participant.statuses.push(statusInstanceId);
    if (category) {
      participant.statusCategories ??= {};
      participant.statusCategories[statusInstanceId] = category;
    }
    if (normalizedSource) {
      participant.statusSources ??= [];
      participant.statusSources.push({ statusInstanceId, ...normalizedSource });
    }
  } else {
    const recorded = (participant.statusSources ?? []).find(item => item.statusInstanceId === statusInstanceId);
    if (normalizedSource && (!recorded || recorded.type !== normalizedSource.type || recorded.id !== normalizedSource.id)) {
      const error = new Error('Status source does not match the recorded source');
      error.code = 'status_source_mismatch';
      throw error;
    }
    participant.statuses = participant.statuses.filter(id => id !== statusInstanceId);
    if (participant.statusCategories) delete participant.statusCategories[statusInstanceId];
    participant.statusSources = (participant.statusSources ?? []).filter(item => item.statusInstanceId !== statusInstanceId);
  }
  next.events.push({
    id: next.events.length + 1,
    type: operation === 'apply' ? 'participant_status_applied' : 'participant_status_removed',
    participantId,
    statusInstanceId,
    source: normalizedSource,
    category: operation === 'apply' ? (category ?? null) : previousCategory,
    timestamp
  });
  next.phase = operation === 'apply' ? 'status_applied' : 'status_removed';
  next.updatedAt = timestamp;
  return next;
}

export function applyParticipantStatus(state, participantId, statusInstanceId, timestamp = Date.now(), source = null, category = null) {
  return changeParticipantStatus(state, participantId, statusInstanceId, 'apply', timestamp, source, category);
}

export function removeParticipantStatus(state, participantId, statusInstanceId, timestamp = Date.now(), source = null) {
  return changeParticipantStatus(state, participantId, statusInstanceId, 'remove', timestamp, source);
}

export function evaluateTurnAction(state, action, definitions = {}) {
  if (!isRecord(state) || state.status !== 'active') {
    return { status: 'invalid', reason: 'battle_not_active' };
  }
  if (!isRecord(action)) return { status: 'invalid', reason: 'action_must_be_object' };
  if (!isRecord(definitions)) return { status: 'invalid', reason: 'definitions_must_be_object' };
  if (typeof action.actorId !== 'string' || !action.actorId.trim()) {
    return { status: 'invalid', reason: 'actor_id_required' };
  }
  if (typeof action.kind !== 'string' || !action.kind.trim()) {
    return { status: 'invalid', reason: 'turn_action_kind_required' };
  }
  if (!state.activeParticipantId) {
    return { status: 'failed', reason: 'no_active_turn', kind: action.kind, actorId: action.actorId };
  }
  if (state.activeParticipantId !== action.actorId) {
    return { status: 'failed', reason: 'not_active_participant', kind: action.kind, actorId: action.actorId };
  }
  const actor = state.participants.find(item => item.id === action.actorId);
  if (!actor) return { status: 'invalid', reason: 'actor_not_in_battle' };
  if (actor.operationalStatus !== 'active') {
    return { status: 'failed', reason: 'actor_not_active', kind: action.kind, actorId: action.actorId };
  }

  let evaluation;
  switch (action.kind) {
    case 'battle_action': {
      if (!isRecord(action.action) || action.action.actorId !== action.actorId) {
        return { status: 'invalid', reason: 'battle_action_actor_mismatch', kind: action.kind, actorId: action.actorId };
      }
      evaluation = evaluateBattleAction(state, action.action, definitions.battleAction ?? {});
      break;
    }
    case 'movement':
      evaluation = evaluateParticipantMovement(
        state, action.actorId, action.destination, definitions.movement ?? {}
      );
      break;
    case 'movement_path':
      evaluation = evaluateMovementPath(
        state, action.actorId, action.waypoints, definitions.movement ?? {}
      );
      break;
    case 'gu_activation':
      evaluation = evaluateGuActivation(
        state, { actorId: action.actorId, guId: action.guId }, definitions.guActivation ?? {}
      );
      break;
    case 'end_turn': {
      const queue = action.queue;
      if (!isRecord(queue) || queue.activeParticipantId !== action.actorId ||
          !Array.isArray(queue.order) || !queue.order.includes(action.actorId) ||
          !Array.isArray(queue.completed) || queue.completed.includes(action.actorId)) {
        return { status: 'invalid', reason: 'invalid_queued_turn_ownership', kind: action.kind, actorId: action.actorId };
      }
      evaluation = { status: 'ready', reason: null, round: queue.round };
      break;
    }
    case 'item_use':
      evaluation = evaluateItemUse(state, {
        actorId: action.actorId,
        itemId: action.itemId,
        quantity: action.quantity ?? 1
      });
      break;
    default:
      return { status: 'invalid', reason: 'unsupported_turn_action_kind', kind: action.kind, actorId: action.actorId };
  }

  return {
    status: evaluation.status,
    reason: evaluation.reason ?? null,
    kind: action.kind,
    actorId: action.actorId,
    evaluation
  };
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
