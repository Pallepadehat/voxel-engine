/** Distance fog, shared by every renderer so the world and particles fade the same way. */
export interface Fog {
  /** RGB in 0..1. Usually the sky color. */
  readonly color: Float32Array;
  /** Where fog starts, in meters. */
  start: number;
  /** Where everything is fully fogged, in meters. */
  end: number;
}
