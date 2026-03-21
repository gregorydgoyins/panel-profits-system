import EventEmitter from "events";

class NewsBus extends EventEmitter {
  publish(event) {
    this.emit("news", event);
  }
}

export const newsBus = new NewsBus();
