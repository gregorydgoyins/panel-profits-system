import { pulse } from "./pulse.js";
import { newsBus } from "./newsBus.js";

pulse.on("tick", ({ marketState, sessionPhase, utc }) => {
  if (marketState === "MARKET_OPEN") {
    newsBus.publish({
      type: "ADVANCE",
      urgency: "NORMAL",
      time: utc
    });
  }

  if (sessionPhase === "OPENING_DRIVE") {
    newsBus.publish({
      type: "BREAKING",
      urgency: "HIGH",
      time: utc
    });
  }
});
