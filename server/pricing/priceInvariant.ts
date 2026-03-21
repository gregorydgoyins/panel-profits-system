const EPSILON = 0.0001;

type PriceLike = {
  share_price?: number | null;
  tsp?: number | null;
  wav?: number | null;
  canonical_share_price?: number | null;
};

export function enforceCanonicalPriceInvariant<T extends PriceLike>(
  obj: T,
  context: string = 'unknown'
): T {
  const { share_price, tsp, wav } = obj;

  if (share_price != null && tsp == null) {
    throwInvariant(
      `share_price exists without tsp`,
      obj,
      context
    );
  }

  if (wav != null && tsp == null) {
    throwInvariant(
      `wav exists without tsp`,
      obj,
      context
    );
  }

  if (wav != null && tsp != null) {
    const expectedWav = tsp * 100;
    if (Math.abs(wav - expectedWav) > EPSILON) {
      throwInvariant(
        `wav (${wav}) does not equal tsp * 100 (${expectedWav})`,
        obj,
        context
      );
    }
  }

  return obj;
}

function throwInvariant(message: string, obj: any, context: string) {
  const error = `[PRICE INVARIANT VIOLATION] ${message} | context=${context}`;

  if (process.env.NODE_ENV !== 'production') {
    throw new Error(error);
  } else {
    console.error(error, obj);
    delete obj.share_price;
    delete obj.wav;
  }
}
