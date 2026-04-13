import { type Camera, Vector3 } from 'three';
import type { PinchState } from '../types/gesture';
import { ClothMesh } from '../three/ClothMesh';
import { ClothSimulation } from '../three/ClothSimulation';
import { HandToWorldMapper } from './HandToWorldMapper';

export class ClothGrabController {
  private readonly mapper = new HandToWorldMapper();
  private readonly reusableTarget = new Vector3();
  private activeIndex: number | null = null;

  constructor(
    private readonly simulation: ClothSimulation,
    private readonly clothMesh: ClothMesh,
  ) {}

  update(pinch: PinchState, camera: Camera): void {
    const pointer = pinch.pinchMidpoint;
    if (!pointer) {
      this.release();
      return;
    }

    const worldPoint = this.mapper.project(pointer, camera);
    if (!worldPoint) {
      this.release();
      return;
    }

    if (pinch.isPinched) {
      if (this.activeIndex === null) {
        this.activeIndex = this.findClosestCorner(worldPoint);
        if (this.activeIndex !== null) {
          this.simulation.startGrab(this.activeIndex, worldPoint);
        }
      }

      if (this.activeIndex !== null) {
        this.reusableTarget.copy(worldPoint);
        this.simulation.holdParticle(this.activeIndex, this.reusableTarget);
      }
      return;
    }

    this.release();
  }

  getActiveIndex(): number | null {
    return this.activeIndex;
  }

  private release(): void {
    if (this.activeIndex !== null) {
      this.simulation.endGrab(this.activeIndex);
      this.activeIndex = null;
    }
  }

  private findClosestCorner(worldPoint: Vector3): number | null {
    const corners = this.simulation.getCornerTargets();
    let closestIndex: number | null = null;
    let smallestDistance = Number.POSITIVE_INFINITY;

    for (const corner of corners) {
      const distance = corner.position.distanceTo(worldPoint);
      if (distance < 0.85 && distance < smallestDistance) {
        smallestDistance = distance;
        closestIndex = corner.index;
      }
    }

    return closestIndex;
  }
}
