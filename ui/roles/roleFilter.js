export function filterNewsByRole(role, event) {
  if (role === "CLIENT") return event.urgency !== "HIGH";
  if (role === "ASSOCIATE") return true;
  if (role === "JUNIOR_BROKER") return true;
  if (role === "BROKER") return true;
  if (role === "SENIOR_BROKER") return true;

  return false;
}
