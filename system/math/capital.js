export function transferCapital(from, to, amount) {
  const actual = Math.min(amount, from.capital);
  from.capital -= actual;
  to.capital += actual;
  return actual;
}
