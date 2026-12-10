export interface FaceDirection {
  /** Axis the face points along: 0 = x, 1 = y, 2 = z. */
  readonly axis: 0 | 1 | 2;
  readonly sign: 1 | -1;
  /** Fake directional light, so faces are readable before real lighting exists. */
  readonly shade: number;
}

export const FACE_DIRECTIONS: readonly FaceDirection[] = [
  { axis: 0, sign: 1, shade: 0.8 },
  { axis: 0, sign: -1, shade: 0.8 },
  { axis: 1, sign: 1, shade: 1.0 },
  { axis: 1, sign: -1, shade: 0.5 },
  { axis: 2, sign: 1, shade: 0.9 },
  { axis: 2, sign: -1, shade: 0.9 },
];

type Corners = readonly (readonly [number, number])[];

/**
 * Quad corners in (u, v) units, where u = axis+1 and v = axis+2 (mod 3).
 * (u, v, axis) is a right-handed basis, so this order is counter-clockwise seen from
 * the +axis side. Negative faces use the reverse order. Both keep back-face culling correct.
 */
const CORNERS_POSITIVE: Corners = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];
const CORNERS_NEGATIVE: Corners = [
  [0, 0],
  [0, 1],
  [1, 1],
  [1, 0],
];

export const faceCorners = (sign: 1 | -1): Corners =>
  sign > 0 ? CORNERS_POSITIVE : CORNERS_NEGATIVE;
