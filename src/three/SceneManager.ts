import {
  AmbientLight,
  Clock,
  DirectionalLight,
  Group,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export class SceneManager {
  readonly scene = new Scene();
  readonly camera: PerspectiveCamera;
  readonly renderer: WebGLRenderer;
  readonly controls: OrbitControls;
  readonly root = new Group();

  private readonly clock = new Clock();

  constructor(mountNode: HTMLElement) {
    // Transparent background – camera feed shows through from layer below.
    this.camera = new PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);
    this.camera.position.set(0, 0.4, 5.4);

    this.renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.shadowMap.enabled = true;

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.target.set(0, -0.2, 0);
    // Disable orbit so hands can interact without accidental scene rotation.
    this.controls.enabled = false;

    this.setupLights();
    this.scene.add(this.root);
    mountNode.appendChild(this.renderer.domElement);

    this.onResize();
    window.addEventListener('resize', this.onResize);
  }

  getDelta(): number {
    return this.clock.getDelta();
  }

  getElapsedTime(): number {
    return this.clock.elapsedTime;
  }

  render(): void {
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    window.removeEventListener('resize', this.onResize);
    this.controls.dispose();
    this.renderer.dispose();
  }

  private setupLights(): void {
    this.scene.add(new AmbientLight(0xffffff, 2.2));

    const key = new DirectionalLight(0xfff4e0, 3.2);
    key.position.set(3, 5, 4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    this.scene.add(key);

    const rim = new DirectionalLight(0x80aaff, 1.2);
    rim.position.set(-4, 0, -3);
    this.scene.add(rim);
  }

  private onResize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  };
}
