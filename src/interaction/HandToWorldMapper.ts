import { Plane, Raycaster, Vector2, Vector3, type Camera } from 'three';
import type { Landmark2D } from '../types/gesture';

export class HandToWorldMapper {
  private readonly raycaster = new Raycaster();
  private readonly plane = new Plane(new Vector3(0, 0, 1), 0);
  private readonly ndc = new Vector2();
  private readonly hitPoint = new Vector3();

  project(pointer: Landmark2D, camera: Camera): Vector3 | null {
    this.ndc.set(pointer.x * 2 - 1, -(pointer.y * 2 - 1));
    this.raycaster.setFromCamera(this.ndc, camera);

    const didHit = this.raycaster.ray.intersectPlane(this.plane, this.hitPoint);
    if (!didHit) {
      return null;
    }

    return this.hitPoint.clone();
  }
}
