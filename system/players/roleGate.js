export function canPerform(role, action) {
  const map = {
    CLIENT: [],
    ASSOCIATE: ["RESEARCH_SIGNAL"],
    JUNIOR_BROKER: ["RESEARCH_SIGNAL", "WHISPER"],
    BROKER: ["RESEARCH_SIGNAL", "WHISPER", "RECOMMENDATION"],
    SENIOR_BROKER: ["RESEARCH_SIGNAL", "WHISPER", "RECOMMENDATION", "DEAL_STRUCTURE"],
    AGENCY_OWNER: Object.values
  };

  return map[role]?.includes(action) || false;
}
