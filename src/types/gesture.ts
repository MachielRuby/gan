export interface Landmark2D {
  x: number;
  y: number;
  score?: number;
  z?: number;
}

export interface HandFrame {
  landmarks: Landmark2D[];
  handedness: 'Left' | 'Right' | 'Unknown';
  pinchDistance: number;
  confidence: number;
  timestamp: number;
}

export type PinchPhase = 'idle' | 'candidate' | 'pinched';

export interface PinchState {
  phase: PinchPhase;
  isPinched: boolean;
  pinchStrength: number;
  pointer: Landmark2D | null;
  pinchMidpoint: Landmark2D | null;
}
