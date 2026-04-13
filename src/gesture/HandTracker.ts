import {
  FilesetResolver,
  HandLandmarker,
  type HandLandmarkerResult,
} from '@mediapipe/tasks-vision';
import type { HandFrame, Landmark2D } from '../types/gesture';

export type ModelState = 'loading' | 'ready' | 'error';

export class HandTracker {
  readonly video = document.createElement('video');

  private landmarker: HandLandmarker | null = null;
  private stream: MediaStream | null = null;
  private lastFrame: HandFrame | null = null;
  private lastInferenceMs = 0;
  private state: ModelState = 'loading';
  private stateError = '';
  private lastDetectTime = 0;

  constructor(private readonly targetFps: number = 30) {
    this.video.autoplay = true;
    this.video.muted = true;
    this.video.playsInline = true;
    this.video.setAttribute('muted', '');
    this.video.setAttribute('playsinline', '');
    this.video.setAttribute('autoplay', '');
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  async start(): Promise<void> {
    this.stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    this.video.srcObject = this.stream;

    await new Promise<void>((resolve, reject) => {
      const onReady = () => { clearTimeout(timer); resolve(); };
      const timer = setTimeout(onReady, 4000);
      this.video.addEventListener('canplay', onReady, { once: true });
      this.video.addEventListener('error', () => {
        clearTimeout(timer);
        reject(this.video.error ?? new Error('Video element error'));
      }, { once: true });
    });

    await this.video.play();
    void this.loadModel();
  }

  stop(): void {
    this.landmarker?.close();
    this.landmarker = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
  }

  // ── Called from App.loop every rAF frame ──────────────────────────────────

  poll(): void {
    if (!this.landmarker) return;
    if (this.video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;

    // Throttle to targetFps.
    const now = performance.now();
    if (now - this.lastDetectTime < 1000 / this.targetFps) return;
    this.lastDetectTime = now;

    const t0 = performance.now();
    let result: HandLandmarkerResult;
    try {
      result = this.landmarker.detectForVideo(this.video, now);
    } catch (err) {
      console.warn('[HandTracker] detectForVideo error:', err);
      return;
    }
    this.lastInferenceMs = performance.now() - t0;

    if (!result.landmarks.length) {
      this.lastFrame = null;
      return;
    }

    // MediaPipe landmarks are already normalized [0,1] in video-frame space.
    const raw = result.landmarks[0];
    const raw3d = result.worldLandmarks?.[0];

    const landmarks: Landmark2D[] = raw.map((p, i) => ({
      x: p.x,
      y: p.y,
      z: raw3d?.[i]?.z ?? p.z,
    }));

    const thumb = landmarks[4];
    const idx = landmarks[8];
    const pinchDistance = Math.hypot(idx.x - thumb.x, idx.y - thumb.y);

    const handedness = result.handednesses?.[0]?.[0]?.categoryName as 'Left' | 'Right' | undefined;

    this.lastFrame = {
      landmarks,
      handedness: handedness ?? 'Unknown',
      pinchDistance,
      confidence: result.handednesses?.[0]?.[0]?.score ?? 0.5,
      timestamp: now,
    };
  }

  getFrame(): HandFrame | null { return this.lastFrame; }
  getInferenceMs(): number { return this.lastInferenceMs; }
  getModelState(): ModelState { return this.state; }
  getModelError(): string { return this.stateError; }

  // ── Private ───────────────────────────────────────────────────────────────

  private async loadModel(): Promise<void> {
    try {
      console.log('[HandTracker] Loading MediaPipe WASM runtime…');
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.34/wasm',
      );

      console.log('[HandTracker] Creating HandLandmarker (local model)…');
      this.landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: '/models/hand_landmarker.task',
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numHands: 1,
        minHandDetectionConfidence: 0.5,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });

      console.log('[HandTracker] HandLandmarker ready.');
      this.state = 'ready';
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.stateError = msg;
      this.state = 'error';
      console.error('[HandTracker] Model load FAILED:', err);
    }
  }
}
