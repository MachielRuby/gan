import type { HandFrame, PinchState } from '../types/gesture';

const THUMB_TIP = 4;
const INDEX_TIP = 8;

export class PinchDetector {
  private smoothedDistance = 0.2;
  private phase: PinchState['phase'] = 'idle';
  private sustainFrames = 0;

  update(frame: HandFrame | null): PinchState {
    if (!frame || frame.landmarks.length <= INDEX_TIP) {
      this.phase = 'idle';
      this.sustainFrames = 0;
      return {
        phase: this.phase,
        isPinched: false,
        pinchStrength: 0,
        pointer: null,
        pinchMidpoint: null,
      };
    }

    const thumb = frame.landmarks[THUMB_TIP];
    const index = frame.landmarks[INDEX_TIP];
    const distance = Math.hypot(index.x - thumb.x, index.y - thumb.y);
    this.smoothedDistance = this.smoothedDistance * 0.75 + distance * 0.25;

    const pinchStrength = 1 - Math.min(this.smoothedDistance / 0.14, 1);
    const midpoint = {
      x: (thumb.x + index.x) * 0.5,
      y: (thumb.y + index.y) * 0.5,
      z: ((thumb.z ?? 0) + (index.z ?? 0)) * 0.5,
    };

    if (this.phase === 'idle' && this.smoothedDistance < 0.085 && frame.confidence > 0.35) {
      this.phase = 'candidate';
      this.sustainFrames = 1;
    } else if (this.phase === 'candidate') {
      if (this.smoothedDistance < 0.08) {
        this.sustainFrames += 1;
        if (this.sustainFrames >= 3) {
          this.phase = 'pinched';
        }
      } else {
        this.phase = 'idle';
        this.sustainFrames = 0;
      }
    } else if (this.phase === 'pinched' && this.smoothedDistance > 0.11) {
      this.phase = 'idle';
      this.sustainFrames = 0;
    }

    return {
      phase: this.phase,
      isPinched: this.phase === 'pinched',
      pinchStrength,
      pointer: index,
      pinchMidpoint: midpoint,
    };
  }
}
