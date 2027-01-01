/** What both maps take, and where pins lie on the drawn one. */
export interface MapPin { id: string; label: string; latitude: number; longitude: number }

export interface MapViewProps {
  testID: string;
  /** what the map shows, for those who cannot see it */
  label: string;
  pins: MapPin[];
  onPin?: (id: string) => unknown;
  /** the pin that stands out */
  selected?: string | null;
  height?: number;
  /** said over the map when there are no pins */
  empty?: string;
}

export interface Room { side: number; top: number; bottom: number }
export interface Spot { x: number; y: number }
export type Side = 'below' | 'above' | null;

/** East is right and north is up, both at one scale, as large as the box allows; in the middle of the free room. */
export function spotsOf(pins: MapPin[], width: number, height: number, room: Room): Spot[] {
  if (!pins.length) return [];
  const squeeze = Math.cos((pins.reduce((all, pin) => all + pin.latitude, 0) / pins.length) * (Math.PI / 180));
  const flat = pins.map((pin) => ({ x: pin.longitude * squeeze, y: -pin.latitude }));
  const [xs, ys] = [flat.map((spot) => spot.x), flat.map((spot) => spot.y)];
  const [west, east, north, south] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const free = { x: Math.max(0, width - 2 * room.side), y: Math.max(0, height - room.top - room.bottom) };
  const fits = Math.min(east > west ? free.x / (east - west) : Infinity, south > north ? free.y / (south - north) : Infinity);
  const scale = Number.isFinite(fits) ? fits : 0;
  return flat.map((spot) => ({ x: width / 2 + (spot.x - (west + east) / 2) * scale, y: room.top + free.y / 2 + (spot.y - (north + south) / 2) * scale }));
}

interface Box { left: number; right: number; top: number; bottom: number }
const meet = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** Where each pin's name goes so that no name covers another name or pin; null: no room, the pin stands without it. */
export function sidesOf(spots: Spot[], widths: number[], line: number, mark: number, box: { width: number; height: number }, first: number): Side[] {
  const taken: Box[] = spots.map(({ x, y }) => ({ left: x - mark * 0.35, right: x + mark * 0.35, top: y - mark, bottom: y }));
  const sides: Side[] = spots.map(() => null);
  const order = spots.map((_, i) => i).sort((a, b) => Number(b === first) - Number(a === first));
  for (const i of order) {
    const { x, y } = spots[i]!;
    const across = { left: x - widths[i]! / 2, right: x + widths[i]! / 2 };
    const places = [['below', { ...across, top: y + 1, bottom: y + line + 1 }], ['above', { ...across, top: y - mark - line, bottom: y - mark }]] as const;
    const free = places.find(([, at]) => at.left >= 0 && at.right <= box.width && at.top >= 0 && at.bottom <= box.height && !taken.some((other) => meet(at, other)));
    const chosen = free ?? (i === first ? places[0] : undefined); // the pin that stands out always says its name
    if (chosen) { sides[i] = chosen[0]; taken.push(chosen[1]); }
  }
  return sides;
}
