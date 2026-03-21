let subscribers: (() => void)[] = [];

setInterval(() => {
  subscribers.forEach(fn => fn());
}, 1000);

export function subscribePulse(fn: () => void) {
  subscribers.push(fn);
  return () => {
    subscribers = subscribers.filter(f => f !== fn);
  };
}
