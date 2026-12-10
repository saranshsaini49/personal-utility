/** The first value of an Expo Router search param, which can arrive as a string array. */
export function firstParam(param: string | string[] | undefined): string | undefined {
  return Array.isArray(param) ? param[0] : param;
}

/** Parses an Expo Router `[id]` param. Returns null for anything but a positive integer. */
export function parseRouteId(param: string | string[] | undefined): number | null {
  const raw = firstParam(param);
  if (!raw || !/^[1-9]\d*$/.test(raw)) {
    return null;
  }
  const id = Number(raw);
  return Number.isSafeInteger(id) ? id : null;
}
