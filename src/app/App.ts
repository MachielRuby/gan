import { DoubleSide, Mesh, MeshPhysicalMaterial, PlaneGeometry } from 'three';
import { SkeletonRenderer } from '../gesture/SkeletonRenderer';
import { HandTracker } from '../gesture/HandTracker';
import { PinchDetector } from '../gesture/PinchDetector';
import { ClothPointer } from '../interaction/ClothPointer';
import { ClothMesh } from '../three/ClothMesh';
import { ClothSimulation } from '../three/ClothSimulation';
import { SceneManager } from '../three/SceneManager';
import type { ClothConfig } from '../types/cloth';

export class App {
  // ── DOM layers ─────────────────────────────────────────────────────────────
  private readonly sceneHost = document.createElement('div');
  private readonly skeletonCanvas = document.createElement('canvas');
  private readonly statusBadge = document.createElement('div');

  // ── Core modules ───────────────────────────────────────────────────────────
  private readonly tracker = new HandTracker(20);
  private readonly pinchDetector = new PinchDetector();
  private readonly sceneManager: SceneManager;
  private readonly clothSimulation: ClothSimulation;
  private readonly clothMesh: ClothMesh;
  private readonly pointer: ClothPointer;
  private readonly skeleton: SkeletonRenderer;

  private rafId = 0;
  private lastStatusText = '';
  private statusTick = 0;
  private loggedFirstFrame = false;

  constructor(private readonly root: HTMLElement) {
    root.className = 'app-root';

    // Layer 1: camera video (behind everything, mirrored via CSS)
    this.tracker.video.className = 'camera-feed';

    // Layer 2: Three.js scene (transparent canvas)
    this.sceneHost.className = 'scene-host';
    this.sceneManager = new SceneManager(this.sceneHost);

    // Cloth setup
    const cfg: ClothConfig = {
      width: 3.2,
      height: 4.2,
      segmentsX: 20,
      segmentsY: 28,
      gravity: 12,
      damping: 0.988,
      stiffness: 0.94,
      iterations: 6,
      pinTopCorners: true,
    };
    this.clothSimulation = new ClothSimulation(cfg);
    this.clothMesh = new ClothMesh(
      this.clothSimulation,
      cfg.width,
      cfg.height,
      cfg.segmentsX,
      cfg.segmentsY,
    );
    // Use a fabric-like material that contrasts nicely with any background
    (this.clothMesh.mesh.material as MeshPhysicalMaterial).dispose();
    this.clothMesh.mesh.material = new MeshPhysicalMaterial({
      color: 0xf5ede0,
      roughness: 0.72,
      metalness: 0,
      transparent: true,
      opacity: 0.92,
      sheen: 0.8,
      sheenColor: 0xc8a870,
      side: DoubleSide,
    });
    this.clothMesh.mesh.position.y = 0.2;
    this.sceneManager.root.add(this.clothMesh.mesh);

    // Decorative rail at top (thin bar behind cloth attachment points)
    const rail = new Mesh(
      new PlaneGeometry(3.6, 0.06),
      new MeshPhysicalMaterial({ color: 0x4a3320, roughness: 0.6, metalness: 0.3 }),
    );
    rail.position.y = 2.34;
    this.sceneManager.root.add(rail);

    // Cloth pointer (finger → cloth interaction)
    this.pointer = new ClothPointer(this.clothSimulation);

    // Layer 3: skeleton overlay canvas
    this.skeletonCanvas.className = 'skeleton-canvas';
    this.skeleton = new SkeletonRenderer(this.skeletonCanvas);

    // Layer 4: HUD
    const hud = document.createElement('div');
    hud.className = 'hud';
    this.statusBadge.className = 'status-badge';
    hud.appendChild(this.statusBadge);

    root.append(this.tracker.video, this.sceneHost, this.skeletonCanvas, hud);
  }

  async bootstrap(): Promise<void> {
    this.syncCanvasSize();
    window.addEventListener('resize', this.syncCanvasSize);

    this.setStatus('摄像头连接中…');

    try {
      await this.tracker.start();
    } catch (err) {
      const message = err instanceof DOMException
        ? (err.name === 'NotAllowedError'
          ? '摄像头权限被拒绝，请在浏览器设置中允许后刷新'
          : `摄像头错误：${err.message}`)
        : '加载失败，请刷新重试';
      this.setStatus(message);
      throw err;
    }

    // status badge is now driven by updateStatusBadge() inside the render loop
    this.loop();
  }

  private loop = (): void => {
    const delta = this.sceneManager.getDelta();
    const elapsed = this.sceneManager.getElapsedTime();

    // Ask the hand tracker to fire off a new detection if it's idle.
    this.tracker.poll();

    const frame = this.tracker.getFrame();
    const pinch = this.pinchDetector.update(frame);

    // Debug: log once when we first receive hand data in the render loop.
    if (frame && !this.loggedFirstFrame) {
      this.loggedFirstFrame = true;
      const p = frame.landmarks[8]; // index finger tip
      console.log(`[App] First frame in render loop – ${frame.landmarks.length} landmarks, indexTip=(${p.x.toFixed(3)}, ${p.y.toFixed(3)})`);
    }

    // Update status badge at ~4 fps.
    this.statusTick += 1;
    if (this.statusTick % 15 === 0) {
      this.updateStatusBadge(frame);
    }

    // Skeleton overlay
    const videoW = this.tracker.video.videoWidth || 1;
    const videoH = this.tracker.video.videoHeight || 1;
    this.skeleton.draw(frame?.landmarks ?? null, pinch.isPinched, videoW, videoH);

    // Cloth interaction
    const indexTip = frame?.landmarks[8] ?? null;
    this.pointer.update(pinch, indexTip, this.sceneManager.camera);

    // Physics + render
    this.clothSimulation.update(delta, elapsed);
    this.clothMesh.syncFromSimulation();
    this.sceneManager.render();

    this.rafId = requestAnimationFrame(this.loop);
  };

  private syncCanvasSize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.skeleton.resize(w, h);
  };

  private updateStatusBadge(frame: import('../types/gesture').HandFrame | null): void {
    const ms = this.tracker.getModelState();
    let text: string;

    if (ms === 'error') {
      text = `手势模型加载失败 — ${this.tracker.getModelError() || '请检查网络后刷新'}`;
    } else if (ms === 'loading') {
      text = '手势模型下载中（首次需要数秒）…';
    } else if (frame) {
      text = '张开手指推动布料 · 捏合拇指与食指拖拽布料';
    } else {
      text = '模型就绪 — 将手伸入画面';
    }

    this.setStatus(text);
  }

  private setStatus(text: string): void {
    if (text === this.lastStatusText) return;
    this.lastStatusText = text;
    this.statusBadge.textContent = text;
  }

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.syncCanvasSize);
    this.tracker.stop();
    this.sceneManager.dispose();
  }
}
