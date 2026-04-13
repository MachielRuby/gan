import GUI from 'lil-gui';

export interface DebugMetrics {
  fps: number;
  inferenceMs: number;
  pinchDistance: number;
  pinchStrength: number;
  phase: string;
  activeCorner: string;
}

export class DebugPanel {
  private readonly gui = new GUI({ title: 'Hand Cloth Lab' });
  private readonly metrics: DebugMetrics = {
    fps: 0,
    inferenceMs: 0,
    pinchDistance: 0,
    pinchStrength: 0,
    phase: 'idle',
    activeCorner: 'none',
  };

  constructor() {
    this.gui.domElement.style.zIndex = '30';
    this.gui.add(this.metrics, 'fps').name('FPS').listen();
    this.gui.add(this.metrics, 'inferenceMs').name('Inference').listen();
    this.gui.add(this.metrics, 'pinchDistance').name('Pinch Dist').listen();
    this.gui.add(this.metrics, 'pinchStrength').name('Pinch Strength').listen();
    this.gui.add(this.metrics, 'phase').name('Phase').listen();
    this.gui.add(this.metrics, 'activeCorner').name('Corner').listen();
  }

  update(partial: Partial<DebugMetrics>): void {
    Object.assign(this.metrics, partial);
  }

  destroy(): void {
    this.gui.destroy();
  }
}
