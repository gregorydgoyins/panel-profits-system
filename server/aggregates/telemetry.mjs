/**
 * AGGREGATE TELEMETRY (Quiet Instrumentation)
 * 
 * Track player behavior around indices without surfacing it.
 * We measure reaction, not price.
 * 
 * Log quietly:
 * - how often players check it
 * - whether they trade against it
 * - whether they reference it indirectly
 * - whether other decisions correlate with its movement
 * - whether it becomes a superstition anchor
 * 
 * Looking for sentences players eventually say:
 * - "When TEST-CORE dips, I wait."
 * - "TEST-CORE always lies."
 * - "Nothing bad happens while TEST-CORE is flat."
 */

import { getCurrentTick } from './tickProvider.mjs';

const telemetryStore = {
  views: [],
  correlatedActions: [],
  references: [],
};

export function recordIndexView(aggregateId, playerId = null, context = null) {
  telemetryStore.views.push({
    aggregate_id: aggregateId,
    player_id: playerId,
    context,
    tick: getCurrentTick(),
  });
}

export function recordCorrelatedAction(aggregateId, action, playerId = null, metadata = null) {
  telemetryStore.correlatedActions.push({
    aggregate_id: aggregateId,
    action,
    player_id: playerId,
    metadata,
    tick: getCurrentTick(),
  });
}

export function recordIndirectReference(aggregateId, referenceType, playerId = null) {
  telemetryStore.references.push({
    aggregate_id: aggregateId,
    reference_type: referenceType,
    player_id: playerId,
    tick: getCurrentTick(),
  });
}

export function getTelemetrySummary(aggregateId = null) {
  const filter = aggregateId 
    ? (item) => item.aggregate_id === aggregateId
    : () => true;

  return {
    total_views: telemetryStore.views.filter(filter).length,
    total_correlated_actions: telemetryStore.correlatedActions.filter(filter).length,
    total_indirect_references: telemetryStore.references.filter(filter).length,
    view_frequency_by_aggregate: countByAggregate(telemetryStore.views),
    action_types: countByField(telemetryStore.correlatedActions.filter(filter), 'action'),
    reference_types: countByField(telemetryStore.references.filter(filter), 'reference_type'),
  };
}

function countByAggregate(items) {
  return items.reduce((acc, item) => {
    acc[item.aggregate_id] = (acc[item.aggregate_id] || 0) + 1;
    return acc;
  }, {});
}

function countByField(items, field) {
  return items.reduce((acc, item) => {
    const key = item[field] || 'unknown';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
}

export function clearTelemetry() {
  telemetryStore.views = [];
  telemetryStore.correlatedActions = [];
  telemetryStore.references = [];
}
