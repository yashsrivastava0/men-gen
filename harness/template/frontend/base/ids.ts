/** Test IDs (design 7.12): `SCR-006.done:task-1` is spec ID, colon, entity ID. A part of it keeps the entity at the end. */
export function subId(testID: string, part: string): string {
  const colon = testID.indexOf(':');
  return colon < 0 ? `${testID}.${part}` : `${testID.slice(0, colon)}.${part}${testID.slice(colon)}`;
}
export const itemId = (testID: string, entity: string): string => `${testID}:${entity}`;
