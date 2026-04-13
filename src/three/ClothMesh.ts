import {
  DoubleSide,
  Mesh,
  MeshPhysicalMaterial,
  PlaneGeometry,
  Vector3,
} from 'three';
import { ClothSimulation } from './ClothSimulation';

export class ClothMesh {
  readonly mesh: Mesh;

  private readonly geometry: PlaneGeometry;
  private readonly simulation: ClothSimulation;
  private readonly positionHelper = new Vector3();

  constructor(simulation: ClothSimulation, width: number, height: number, segmentsX: number, segmentsY: number) {
    this.simulation = simulation;
    this.geometry = new PlaneGeometry(width, height, segmentsX, segmentsY);
    this.geometry.rotateY(Math.PI);

    const material = new MeshPhysicalMaterial({
      color: 0xf3efe6,
      roughness: 0.74,
      metalness: 0.02,
      clearcoat: 0.18,
      clearcoatRoughness: 0.7,
      sheen: 0.6,
      sheenColor: 0xb99870,
      side: DoubleSide,
    });

    this.mesh = new Mesh(this.geometry, material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
  }

  syncFromSimulation(): void {
    const attribute = this.geometry.attributes.position;
    const positions = this.simulation.positions;

    for (let index = 0; index < positions.length; index += 3) {
      attribute.setXYZ(index / 3, positions[index], positions[index + 1], positions[index + 2]);
    }

    attribute.needsUpdate = true;
    this.geometry.computeVertexNormals();
  }

  getWorldPositionAt(index: number): Vector3 {
    const attribute = this.geometry.attributes.position;
    this.positionHelper.set(attribute.getX(index), attribute.getY(index), attribute.getZ(index));
    return this.mesh.localToWorld(this.positionHelper.clone());
  }
}
