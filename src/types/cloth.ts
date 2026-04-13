import type { Vector3 } from 'three';

export interface ClothConfig {
  width: number;
  height: number;
  segmentsX: number;
  segmentsY: number;
  gravity: number;
  damping: number;
  stiffness: number;
  iterations: number;
  pinTopCorners: boolean;
}

export interface GrabTarget {
  index: number;
  position: Vector3;
}
