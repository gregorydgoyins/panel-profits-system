export function allocateCapital(client, firm) {
  const flow = client.capital * client.conviction * 0.005;
  client.capital -= flow;
  firm.capitalPool += flow;
}
