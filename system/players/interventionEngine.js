import { canPerform } from "./roleGate.js";
import { ACTIONS } from "./actions.js";

export function intervene({ actor, role, action, target, world }) {
  if (!canPerform(role, action)) return;

  switch (action) {
    case ACTIONS.RESEARCH_SIGNAL:
      target.conviction = Math.min(1, target.conviction + 0.05);
      break;

    case ACTIONS.WHISPER:
      target.reputation = Math.min(1, target.reputation + 0.03);
      break;

    case ACTIONS.RECOMMENDATION:
      target.conviction = Math.min(1, target.conviction + 0.1);
      break;

    case ACTIONS.DEAL_STRUCTURE:
      target.capitalPool *= 1.01;
      break;

    case ACTIONS.CAPITAL_FORMATION:
      world.firms.push(target);
      break;
  }
}
