import { Vector3 } from 'three';
import type { ClothConfig, GrabTarget } from '../types/cloth';

interface Particle {
  current: Vector3;
  previous: Vector3;
  acceleration: Vector3;
  inverseMass: number;
  pinned: boolean;
  pinPosition: Vector3 | null;
}

interface Constraint {
  a: number;
  b: number;
  restLength: number;
}

export class ClothSimulation {
  private readonly particles: Particle[] = [];
  private readonly constraints: Constraint[] = [];
  private readonly temp = new Vector3();
  private readonly delta = new Vector3();
  private readonly midpoint = new Vector3();
  private readonly force = new Vector3();
  private readonly grabOffsets = new Map<number, Vector3>();
  private readonly cornerIndices: number[];
  private readonly config: ClothConfig;

  constructor(config: ClothConfig) {
    this.config = config;
    this.cornerIndices = [
      0,
      this.config.segmentsX,
      this.indexAt(0, this.config.segmentsY),
      this.indexAt(this.config.segmentsX, this.config.segmentsY),
    ];
    this.createParticles();
    this.createConstraints();
  }

  get positions(): Float32Array {
    const values = new Float32Array(this.particles.length * 3);

    for (let index = 0; index < this.particles.length; index += 1) {
      const position = this.particles[index].current;
      const base = index * 3;
      values[base] = position.x;
      values[base + 1] = position.y;
      values[base + 2] = position.z;
    }

    return values;
  }

  getCornerTargets(): GrabTarget[] {
    return this.cornerIndices.map((index) => ({
      index,
      position: this.particles[index].current.clone(),
    }));
  }

  update(deltaSeconds: number, windTime: number): void {
    const clampedDelta = Math.min(deltaSeconds, 1 / 30);

    this.applyForces(windTime);
    this.integrate(clampedDelta);

    for (let iteration = 0; iteration < this.config.iterations; iteration += 1) {
      this.solveConstraints();
    }
  }

  holdParticle(index: number, target: Vector3): void {
    const particle = this.particles[index];
    if (!particle) {
      return;
    }

    const offset = this.grabOffsets.get(index);
    const nextTarget = offset ? this.temp.copy(target).add(offset) : target;

    particle.current.copy(nextTarget);
    particle.previous.copy(nextTarget);
  }

  startGrab(index: number, worldPosition: Vector3): void {
    const particle = this.particles[index];
    if (!particle) {
      return;
    }

    this.grabOffsets.set(index, particle.current.clone().sub(worldPosition));
  }

  endGrab(index: number): void {
    this.grabOffsets.delete(index);
  }

  private createParticles(): void {
    const mass = 1;
    const originX = -this.config.width / 2;
    const originY = this.config.height / 2;

    for (let row = 0; row <= this.config.segmentsY; row += 1) {
      for (let column = 0; column <= this.config.segmentsX; column += 1) {
        const u = column / this.config.segmentsX;
        const v = row / this.config.segmentsY;
        const position = new Vector3(
          originX + u * this.config.width,
          originY - v * this.config.height,
          0,
        );

        const isTopCorner = this.config.pinTopCorners && row === 0 && (column === 0 || column === this.config.segmentsX);

        this.particles.push({
          current: position.clone(),
          previous: position.clone(),
          acceleration: new Vector3(),
          inverseMass: 1 / mass,
          pinned: isTopCorner,
          pinPosition: isTopCorner ? position.clone() : null,
        });
      }
    }
  }

  private createConstraints(): void {
    const restX = this.config.width / this.config.segmentsX;
    const restY = this.config.height / this.config.segmentsY;
    const restDiagonal = Math.sqrt(restX * restX + restY * restY);

    for (let row = 0; row <= this.config.segmentsY; row += 1) {
      for (let column = 0; column <= this.config.segmentsX; column += 1) {
        const index = this.indexAt(column, row);

        if (column < this.config.segmentsX) {
          this.constraints.push({ a: index, b: this.indexAt(column + 1, row), restLength: restX });
        }

        if (row < this.config.segmentsY) {
          this.constraints.push({ a: index, b: this.indexAt(column, row + 1), restLength: restY });
        }

        if (column < this.config.segmentsX && row < this.config.segmentsY) {
          this.constraints.push({ a: index, b: this.indexAt(column + 1, row + 1), restLength: restDiagonal });
        }

        if (column > 0 && row < this.config.segmentsY) {
          this.constraints.push({ a: index, b: this.indexAt(column - 1, row + 1), restLength: restDiagonal });
        }
      }
    }
  }

  private applyForces(time: number): void {
    for (const particle of this.particles) {
      particle.acceleration.set(0, -this.config.gravity, 0);

      const wave = Math.sin(time * 1.2 + particle.current.x * 1.1 + particle.current.y * 0.4) * 0.45;
      particle.acceleration.z += wave;
      particle.acceleration.x += Math.cos(time * 0.7 + particle.current.y) * 0.15;
    }
  }

  private integrate(deltaSeconds: number): void {
    const damping = Math.pow(this.config.damping, deltaSeconds * 60);
    const dtSq = deltaSeconds * deltaSeconds;

    for (const particle of this.particles) {
      if (particle.pinned && particle.pinPosition) {
        particle.current.copy(particle.pinPosition);
        particle.previous.copy(particle.pinPosition);
        continue;
      }

      const velocity = this.temp.copy(particle.current).sub(particle.previous).multiplyScalar(damping);
      const next = this.delta.copy(particle.current).add(velocity).addScaledVector(particle.acceleration, dtSq * particle.inverseMass);

      particle.previous.copy(particle.current);
      particle.current.copy(next);
    }
  }

  private solveConstraints(): void {
    for (const constraint of this.constraints) {
      const first = this.particles[constraint.a];
      const second = this.particles[constraint.b];

      this.delta.copy(second.current).sub(first.current);
      const distance = this.delta.length();
      if (distance === 0) {
        continue;
      }

      const correction = this.delta.multiplyScalar((distance - constraint.restLength) / distance);
      const stiffness = this.config.stiffness;

      if (!first.pinned) {
        first.current.addScaledVector(correction, 0.5 * stiffness);
      }

      if (!second.pinned) {
        second.current.addScaledVector(correction, -0.5 * stiffness);
      }
    }
  }

  pushParticles(worldPosition: Vector3, radius: number, strength: number): void {
    for (const particle of this.particles) {
      if (particle.pinned) {
        continue;
      }

      const dist = particle.current.distanceTo(worldPosition);
      if (dist < radius && dist > 0.001) {
        const falloff = (1 - dist / radius) ** 2;
        this.force.copy(particle.current).sub(worldPosition).normalize();
        particle.current.addScaledVector(this.force, falloff * strength * 0.016);
      }
    }
  }

  findNearestParticle(worldPosition: Vector3, maxRadius: number): number | null {
    let bestIndex: number | null = null;
    let bestDist = maxRadius;

    for (let i = 0; i < this.particles.length; i += 1) {
      const dist = this.particles[i].current.distanceTo(worldPosition);
      if (dist < bestDist) {
        bestDist = dist;
        bestIndex = i;
      }
    }

    return bestIndex;
  }

  private indexAt(column: number, row: number): number {
    return row * (this.config.segmentsX + 1) + column;
  }
}
