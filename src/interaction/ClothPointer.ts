import { type Camera, Plane, Raycaster, Vector2, Vector3 } from 'three';
import type { PinchState, Landmark2D } from '../types/gesture';
import { ClothSimulation } from '../three/ClothSimulation';

const PUSH_RADIUS = 0.85;
const PUSH_STRENGTH = 28;
const GRAB_RADIUS = 1.6;

/**
 * Y-offset of the cloth mesh in world space (ClothMesh.mesh.position.y).
 * Simulation particles live in their own space; we must subtract this offset
 * from the world-space ray intersection before comparing to particle positions.
 */
const MESH_Y_OFFSET = 0.2;

export class ClothPointer {
  private readonly raycaster = new Raycaster();
  private readonly plane = new Plane(new Vector3(0, 0, 1), 0);
  private readonly ndc = new Vector2();
  private readonly hit = new Vector3();
  private heldIndex: number | null = null;

  constructor(private readonly simulation: ClothSimulation) {}

  update(pinch: PinchState, indexTip: Landmark2D | null, camera: Camera): void {
    // Push cloth away from index fingertip when open hand.
    if (!pinch.isPinched && indexTip) {
      const fp = this.project(indexTip, camera);
      if (fp) {
        this.simulation.pushParticles(fp, PUSH_RADIUS, PUSH_STRENGTH);
      }
    }

    const pointer = pinch.pinchMidpoint;
    if (!pointer) {
      this.release();
      return;
    }

    const wp = this.project(pointer, camera);
    if (!wp) {
      this.release();
      return;
    }

    if (pinch.isPinched) {
      // Start grab on first pinch frame.
      if (this.heldIndex === null) {
        this.heldIndex = this.simulation.findNearestParticle(wp, GRAB_RADIUS);
        if (this.heldIndex !== null) {
          this.simulation.startGrab(this.heldIndex, wp);
        }
      }
      // Drag held particle to current projection.
      if (this.heldIndex !== null) {
        this.simulation.holdParticle(this.heldIndex, wp);
      }
    } else {
      this.release();
    }
  }

  getHeldIndex(): number | null {
    return this.heldIndex;
  }

  private release(): void {
    if (this.heldIndex !== null) {
      this.simulation.endGrab(this.heldIndex);
      this.heldIndex = null;
    }
  }

  private project(point: Landmark2D, camera: Camera): Vector3 | null {
    // Mirror x: MediaPipe landmarks are unflipped; CSS mirrors the video.
    const mx = 1 - point.x;
    this.ndc.set(mx * 2 - 1, -(point.y * 2 - 1));
    this.raycaster.setFromCamera(this.ndc, camera);
    const hit = this.raycaster.ray.intersectPlane(this.plane, this.hit);
    if (!hit) return null;
    // Convert world-space hit to simulation-local space by removing mesh offset.
    return new Vector3(this.hit.x, this.hit.y - MESH_Y_OFFSET, this.hit.z);
  }
}
