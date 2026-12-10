export interface FaceDirection {
  /** Axis the face points along: 0 = x, 1 = y, 2 = z. */
  readonly axis: 0 | 1 | 2;
  readonly sign: 1 | -1;
}

export const FACE_DIRECTIONS: readonly FaceDirection[] = [
  { axis: 0, sign: 1 },
  { axis: 0, sign: -1 },
  { axis: 1, sign: 1 },
  { axis: 1, sign: -1 },
  { axis: 2, sign: 1 },
  { axis: 2, sign: -1 },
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

/**
 * Ambient occlusion brightness by level: 0 = corner boxed in by two solid neighbours,
 * 3 = nothing around it. Darkening creases and corners is what makes voxel scenes read as 3D.
 */
export const AO_CURVE = [0.3, 0.56, 0.8, 1] as const;

/**
 * Packs the AO level of a face's four corners into one byte (2 bits each), from the opaque
 * state of the 8 cells around the face in the layer in front of it.
 * `occluded(du, dv)` answers for du, dv in -1..1.
 */
export function packFaceAo(occluded: (du: number, dv: number) => boolean): number {
  const n = [
    occluded(-1, -1),
    occluded(0, -1),
    occluded(1, -1),
    occluded(-1, 0),
    occluded(1, 0),
    occluded(-1, 1),
    occluded(0, 1),
    occluded(1, 1),
  ];
  // Corner (du, dv) of the face, with du, dv in {0, 1}.
  const level = (side1: boolean, side2: boolean, corner: boolean): number =>
    side1 && side2 ? 0 : 3 - (Number(side1) + Number(side2) + Number(corner));
  const c00 = level(n[3], n[1], n[0]);
  const c10 = level(n[4], n[1], n[2]);
  const c11 = level(n[4], n[6], n[7]);
  const c01 = level(n[3], n[6], n[5]);
  return c00 | (c10 << 2) | (c11 << 4) | (c01 << 6);
}

/** AO level (0..3) of corner (du, dv) from a byte made by `packFaceAo`. */
export function aoLevel(packed: number, du: number, dv: number): number {
  const shift = du === 0 ? (dv === 0 ? 0 : 6) : dv === 0 ? 2 : 4;
  return (packed >> shift) & 3;
}

/** Writes 6 indices for a quad, picking the diagonal that keeps AO gradients smooth. */
export function pushQuadIndices(indices: number[], base: number, ao: readonly number[]): void {
  if (ao[0] + ao[2] > ao[1] + ao[3]) {
    indices.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
  } else {
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
}
