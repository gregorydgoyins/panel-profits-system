import { newsBus } from "../../system/newsBus.js";

let speed = "IDLE";

export function startNewsTicker(render) {
  newsBus.on("news", event => {
    if (event.type === "BREAKING") speed = "FAST";
    if (event.type === "ADVANCE") speed = "NORMAL";

    render({
      speed,
      event
    });
  });
}
