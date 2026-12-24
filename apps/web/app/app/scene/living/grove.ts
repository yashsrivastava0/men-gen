import { context2d, H, PERIOD, type Point, pathMask, radians, sn, surface, W } from "./math";
import { spring } from "./wind";

/** Where a flower head is and how it leans, at one moment. Insects land on it. */
export interface FlowerPose {
  X: number;
  Y: number;
  angle: number;
  pitch: number;
}

export interface Flower {
  id: string;
  trajectory(t: number, strength: number): FlowerPose;
}

/** The moving parts of one photograph (day or night): drawn over that same photograph. */
export interface Grove {
  draw(ctx: CanvasRenderingContext2D, t: number, strength: number): void;
  /** The three swaying flowers; the bee and the moth follow the first (the white cosmos). */
  rig: readonly Flower[];
}

interface Plane {
  pic: HTMLCanvasElement;
  x: number;
  y: number;
}

/** Canvas `filter` is missing in older Safari; the same Gaussian can be drawn as a shadow. */
const canvasFilter =
  typeof CanvasRenderingContext2D !== "undefined" && "filter" in CanvasRenderingContext2D.prototype;

/** Fills the polygon in white with edges blurred by `feather` px (a soft mask). */
function featheredMask(ctx: CanvasRenderingContext2D, pts: readonly Point[], feather: number) {
  if (canvasFilter) {
    ctx.filter = `blur(${feather}px)`;
    pathMask(ctx, pts);
    ctx.filter = "none";
    return;
  }
  // A shadow's blur is twice its standard deviation; CSS blur(r) has a deviation of r. The shape
  // itself is drawn far off to the side so only its blurred shadow lands in place.
  const away = 100_000;
  ctx.save();
  ctx.shadowColor = "white";
  ctx.shadowBlur = feather * 2;
  ctx.shadowOffsetX = away;
  ctx.translate(-away, 0);
  pathMask(ctx, pts);
  ctx.restore();
}

/**
 * Independent depth planes, cut from the photograph: the near out-of-focus petals, three flowers,
 * the grass farther back and the cloud bank. Each has its own root and inertial delay. The frame
 * never pans or zooms. Points are in the photograph's pixels; `isNight` uses the flower heads as
 * measured in the night photograph (a pixel or so away from the day ones).
 */
export function createGrove(photo: CanvasImageSource, isNight: boolean): Grove {
  const plate = surface(W, H);
  context2d(plate).drawImage(photo, 0, 0, W, H);
  const rig: Array<Flower & { draw(ctx: CanvasRenderingContext2D, t: number, strength: number): void }> = [];
  const boughs: Array<(ctx: CanvasRenderingContext2D, t: number, strength: number) => void> = [];

  function plane(pts: readonly Point[], feather = 12): Plane {
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const x0 = Math.max(0, Math.floor(Math.min(...xs) - feather * 3));
    const y0 = Math.max(0, Math.floor(Math.min(...ys) - feather * 3));
    const x1 = Math.min(W, Math.ceil(Math.max(...xs) + feather * 3));
    const y1 = Math.min(H, Math.ceil(Math.max(...ys) + feather * 3));
    const w = x1 - x0;
    const h = y1 - y0;
    const pad = 42;
    const pic = surface(w + pad * 2, h + pad * 2);
    const c = context2d(pic);
    c.translate(pad - x0, pad - y0);
    featheredMask(c, pts, feather);
    c.globalCompositeOperation = "source-in";
    // Small overscan beyond the photo bounds covers exposed texture at the corners.
    const texture = surface(w + pad * 2, h + pad * 2);
    const pc = context2d(texture);
    pc.drawImage(plate, x0, y0, w, h, pad, pad, w, h);
    if (x0 === 0) pc.drawImage(plate, 0, y0, 1, h, 0, pad, pad, h);
    if (y0 === 0) {
      pc.save();
      pc.translate(pad, pad);
      pc.scale(1, -1);
      pc.drawImage(plate, x0, 0, w, pad, 0, 0, w, pad);
      pc.restore();
    }
    if (x1 === W) {
      pc.save();
      pc.translate(2 * pad + w, pad);
      pc.scale(-1, 1);
      pc.drawImage(plate, W - pad, y0, pad, h, 0, 0, pad, h);
      pc.restore();
    }
    if (y1 === H) pc.drawImage(plate, x0, H - 1, w, 1, pad, pad + h, w, pad);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(texture, 0, 0);
    return { pic, x: x0 - pad, y: y0 - pad };
  }

  /** A rigid bunch that rocks about its root. */
  function branch(
    root: Point,
    pts: readonly Point[],
    feather: number,
    amplitude: number,
    rate: number,
    lag: number,
  ) {
    const patch = plane(pts, feather);
    const flex = spring(root[0], rate, 0.56, lag, 0.06, root[1]);
    boughs.push((ctx, t, strength) => {
      const angle = radians(amplitude) * flex(t) * strength;
      ctx.save();
      ctx.translate(root[0], root[1]);
      ctx.rotate(angle);
      ctx.drawImage(patch.pic, patch.x - root[0], patch.y - root[1]);
      ctx.restore();
    });
  }

  interface BloomSpec {
    id: string;
    root: Point;
    tip: Point;
    edge: readonly Point[];
    feather: number;
    deg: number;
    hz: number;
    lag: number;
    joint?: number;
  }

  /**
   * A flower on a stem. A small margin of the actual sky around the bloom travels with it; the
   * feather ends before reaching a neighbouring stalk or another plant. This works in moonlight
   * without a daylight chroma key.
   */
  function bloom(o: BloomSpec) {
    const { pic, x, y } = plane(o.edge, o.feather);
    const [sx, sy] = o.root;
    const [ex, ey] = o.tip;
    const length = Math.hypot(ex - sx, ey - sy);
    const rest = Math.atan2(ey - sy, ex - sx);
    const bend = spring(ex, o.hz, 0.46, o.lag, 0.07, ey);
    const nod = spring(ex, o.hz * 1.7, 0.4, o.lag + 0.12, 0.115, ex);
    const steps = 12;
    // A chain of fixed-length stem segments bends under torque. The flower head follows the tip
    // with a separate angular lag and a slight pitch toward the camera.
    const trajectory = (t: number, strength: number): FlowerPose => {
      let X = sx;
      let Y = sy;
      const q = radians(o.deg) * strength * bend(t);
      for (let k = 1; k <= steps; k++) {
        const a = rest + q * (0.1 + (1.64 * k) / steps);
        X += (length / steps) * Math.cos(a);
        Y += (length / steps) * Math.sin(a);
      }
      const a = nod(t) * strength;
      return {
        X,
        Y,
        angle: q * 0.7 + radians(o.deg * 0.55) * a,
        pitch: Math.cos(0.32 + a * 0.1) / Math.cos(0.32),
      };
    };
    const ux = (ex - sx) / length;
    const uy = (ey - sy) / length;
    const split = o.joint || -14;
    rig.push({
      id: o.id,
      trajectory,
      draw(ctx, t, strength) {
        const pos = trajectory(t, strength);
        // Paint the stem and the heavier flower around the same attachment.
        const stemAngle = Math.atan2(pos.Y - sy, pos.X - sx) - rest;
        const plant = (part: 0 | 1) => {
          ctx.save();
          if (part === 0) {
            ctx.translate(sx, sy);
            ctx.rotate(stemAngle);
            ctx.translate(-sx, -sy);
          } else {
            ctx.translate(pos.X, pos.Y);
            ctx.rotate(pos.angle);
            ctx.scale(1, pos.pitch);
            ctx.translate(-ex, -ey);
          }
          const ax = ex + ux * (split + (part ? -1 : 1));
          const ay = ey + uy * (split + (part ? -1 : 1));
          const L = 400;
          const S = part ? 1 : -1;
          ctx.beginPath();
          ctx.moveTo(ax - uy * L, ay + ux * L);
          ctx.lineTo(ax + uy * L, ay - ux * L);
          ctx.lineTo(ax + uy * L + ux * S * L, ay - ux * L + uy * S * L);
          ctx.lineTo(ax - uy * L + ux * S * L, ay + ux * L + uy * S * L);
          ctx.closePath();
          ctx.clip();
          ctx.drawImage(pic, x, y);
          ctx.restore();
        };
        plant(0);
        plant(1);
      },
    });
  }

  // Each attachment point is in the photograph's pixels. Measure both images independently if
  // swapping in a new pair of photographs.
  const heads: readonly Point[] = isNight
    ? [
        [332, 354],
        [1387, 529],
        [1584, 481],
      ]
    : [
        [333, 355],
        [1388, 530],
        [1585, 481],
      ];
  const head = (i: number): Point => heads[i] ?? [0, 0];
  bloom({
    id: "white",
    root: [267, 412],
    tip: head(0),
    edge: [
      [262, 407],
      [306, 362],
      [269, 323],
      [273, 235],
      [330, 220],
      [415, 266],
      [465, 331],
      [459, 422],
      [374, 416],
      [332, 378],
      [271, 424],
    ],
    feather: 3.2,
    deg: 4.1,
    hz: 1.17,
    lag: 0.03,
    joint: -20,
  });
  bloom({
    id: "pink",
    root: [1297, 584],
    tip: head(1),
    edge: [
      [1292, 579],
      [1362, 532],
      [1345, 505],
      [1353, 468],
      [1403, 466],
      [1462, 490],
      [1450, 537],
      [1394, 548],
      [1300, 592],
    ],
    feather: 3,
    deg: 2.55,
    hz: 0.97,
    lag: 0.12,
    joint: -13,
  });
  bloom({
    id: "far",
    root: [1490, 552],
    tip: head(2),
    edge: [
      [1486, 546],
      [1561, 486],
      [1544, 443],
      [1575, 417],
      [1649, 408],
      [1666, 428],
      [1655, 484],
      [1589, 496],
      [1496, 559],
    ],
    feather: 2.9,
    deg: 2.2,
    hz: 1.23,
    lag: 0.18,
    joint: -14,
  });
  // Rigid bunches farther back move more subtly and at different depths.
  branch(
    [95, 275],
    [
      [-45, -52],
      [564, -52],
      [566, 60],
      [409, 64],
      [358, 44],
      [209, 76],
      [60, 109],
      [-40, 139],
    ],
    10,
    1.05,
    1.18,
    0.02,
  );
  branch(
    [123, 285],
    [
      [108, 185],
      [233, 74],
      [352, 63],
      [500, 73],
      [503, 209],
      [325, 200],
      [215, 254],
      [165, 279],
    ],
    7,
    1.32,
    1.42,
    0.11,
  );
  branch(
    [69, 300],
    [
      [-25, 101],
      [146, 114],
      [202, 162],
      [214, 217],
      [187, 274],
      [102, 291],
      [20, 272],
      [-12, 239],
    ],
    13,
    1.28,
    1.06,
    0.03,
  );
  branch(
    [120, 587],
    [
      [22, 445],
      [106, 441],
      [217, 499],
      [234, 586],
      [187, 609],
      [43, 589],
    ],
    9,
    1.6,
    0.93,
    0.25,
  );
  branch(
    [497, 695],
    [
      [401, 557],
      [486, 538],
      [803, 503],
      [813, 618],
      [715, 664],
      [595, 666],
      [473, 680],
    ],
    13,
    2.8,
    1.35,
    0.4,
  );
  branch(
    [1117, 680],
    [
      [983, 670],
      [1121, 518],
      [1270, 476],
      [1353, 479],
      [1344, 510],
      [1247, 551],
      [1124, 691],
    ],
    7,
    1.24,
    1.03,
    0.27,
  );
  branch(
    [1240, 689],
    [
      [1243, 642],
      [1315, 597],
      [1369, 560],
      [1407, 568],
      [1407, 617],
      [1350, 655],
      [1264, 688],
    ],
    5,
    1.36,
    1.11,
    0.15,
  );
  branch(
    [1468, 469],
    [
      [1445, 440],
      [1522, 376],
      [1712, 322],
      [1712, 409],
      [1587, 422],
      [1511, 463],
      [1465, 477],
    ],
    5,
    1.02,
    1.34,
    0.36,
  );
  branch(
    [1562, 600],
    [
      [1504, 603],
      [1587, 534],
      [1701, 490],
      [1705, 591],
      [1606, 609],
      [1535, 610],
    ],
    6,
    2,
    1.18,
    0.24,
  );
  branch(
    [24, 912],
    [
      [-40, 598],
      [106, 608],
      [207, 686],
      [244, 769],
      [333, 790],
      [347, 992],
      [-44, 984],
    ],
    17,
    1.85,
    0.87,
    0.08,
  );
  branch(
    [1560, 972],
    [
      [1485, 965],
      [1510, 860],
      [1688, 801],
      [1705, 980],
    ],
    16,
    2.2,
    0.98,
    0.4,
  );

  const cloud = plane(
    [
      [938, 495],
      [1018, 458],
      [1169, 384],
      [1307, 296],
      [1438, 173],
      [1546, 46],
      [1669, -35],
      [1730, -53],
      [1720, 312],
      [1528, 349],
      [1402, 446],
      [1295, 463],
      [1180, 495],
      [1063, 571],
      [922, 590],
      [869, 543],
    ],
    16,
  );
  // A gentle eddy pulls a detached tendril across the open sky.
  const cirrus = plane(
    [
      [981, 412],
      [1146, 327],
      [1230, 271],
      [1275, 285],
      [1197, 368],
      [1062, 419],
      [981, 442],
    ],
    8,
  );

  function draw(ctx: CanvasRenderingContext2D, t: number, strength: number) {
    ctx.save();
    const x = strength * (14 * sn(t, 1, -0.59) + 2 * sn(t, 2, 0.68));
    const y = strength * (3.6 * sn(t, 1, 1.3) - 1.9 * sn(t, 2, 0.16));
    ctx.translate(x, y);
    ctx.drawImage(cloud.pic, cloud.x, cloud.y);
    const u = (t / PERIOD + 0.12) % 1;
    ctx.globalAlpha = Math.sin(Math.PI * u) ** 2 * 0.92;
    ctx.drawImage(cirrus.pic, cirrus.x + strength * 102 * (u - 0.5), cirrus.y - 10 * (u - 0.5));
    ctx.restore();
    for (const bough of boughs) bough(ctx, t, strength);
    for (const flower of rig) flower.draw(ctx, t, strength);
  }

  return { draw, rig };
}
