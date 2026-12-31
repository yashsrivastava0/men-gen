/** Which part of the kit is the bar of the main places. No import, so that the harness's own tests can read it. */

/** The names a book gives the part that is its bar (intake reads the same), and the plain `Bar`. The generators hold the same list. */
export const BAR_PARTS = ['PlaceBar', 'PlacesBar', 'TabBar', 'BottomBar', 'NavigationBar', 'Bar'] as const;

export interface BarPart { isStub?: boolean; drawsPlaces?: boolean }

/**
 * The app's own bar: built (not the stub code wrote) and marked `drawsPlaces`, which says that it draws a button for each
 * place it is given. A part without the mark may draw no place at all, and then nobody could move between the main places,
 * so the ready bar of frontend/base stands instead.
 */
export function ownBar<Part extends BarPart>(parts: Record<string, Part | undefined>): Part | undefined {
  return BAR_PARTS.map((name) => parts[name]).find((part) => part && !part.isStub && part.drawsPlaces === true);
}
