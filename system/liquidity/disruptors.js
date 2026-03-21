export function applyDisruptors(ctx, firms) {
  if (ctx.volatility > 0.85) {
    firms.forEach(f => {
      f.capitalPool *= 0.99;
    });
  }
}
