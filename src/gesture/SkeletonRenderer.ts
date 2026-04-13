import type { Landmark2D } from '../types/gesture';

// MediaPipe Hands 21-point bone connections
const CONNECTIONS: [number, number][] = [
  // Thumb
  [0, 1], [1, 2], [2, 3], [3, 4],
  // Index
  [0, 5], [5, 6], [6, 7], [7, 8],
  // Middle
  [0, 9], [9, 10], [10, 11], [11, 12],
  // Ring
  [0, 13], [13, 14], [14, 15], [15, 16],
  // Pinky
  [0, 17], [17, 18], [18, 19], [19, 20],
  // Palm arch
  [5, 9], [9, 13], [13, 17],
];

const FINGERTIPS = new Set([4, 8, 12, 16, 20]);

export class SkeletonRenderer {
  private readonly ctx: CanvasRenderingContext2D;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not get 2D context.');
    this.ctx = ctx;
  }

  /**
   * Draw the hand skeleton on the overlay canvas.
   *
   * Landmarks are normalized [0, 1] in video-frame space (already flipped by
   * TFJS flipHorizontal:true to match the CSS-mirrored video element).
   * We account for object-fit:cover cropping so dots land exactly on the hand.
   */
  draw(
    landmarks: Landmark2D[] | null,
    isPinched: boolean,
    videoWidth: number,
    videoHeight: number,
  ): void {
    const { ctx, canvas } = this;
    const sw = canvas.width;
    const sh = canvas.height;

    ctx.clearRect(0, 0, sw, sh);

    // Always-visible indicator – if you can see this green dot, the canvas is working.
    ctx.fillStyle = 'lime';
    ctx.beginPath();
    ctx.arc(sw - 30, 30, 12, 0, Math.PI * 2);
    ctx.fill();

    if (!landmarks || landmarks.length < 21) return;

    // Compute cover-crop offsets so skeleton aligns with the displayed video.
    const { ox, oy, rw, rh } = this.coverOffsets(videoWidth, videoHeight, sw, sh);

    // Mirror x to match the CSS scaleX(-1) on the video element.
    const sx = (nx: number) => ox + (1 - nx) * rw;
    const sy = (ny: number) => oy + ny * rh;

    // Bones
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    for (const [a, b] of CONNECTIONS) {
      const pa = landmarks[a];
      const pb = landmarks[b];
      ctx.beginPath();
      ctx.moveTo(sx(pa.x), sy(pa.y));
      ctx.lineTo(sx(pb.x), sy(pb.y));
      ctx.stroke();
    }

    // Joints
    for (let i = 0; i < 21; i++) {
      const p = landmarks[i];
      const isTip = FINGERTIPS.has(i);
      ctx.beginPath();
      ctx.arc(sx(p.x), sy(p.y), isTip ? 8 : 4.5, 0, Math.PI * 2);
      ctx.fillStyle = isTip ? 'rgba(255, 90, 30, 0.92)' : 'rgba(255, 220, 140, 0.82)';
      ctx.fill();
    }

    // Pinch indicator between thumb tip (4) and index tip (8)
    if (isPinched) {
      const t = landmarks[4];
      const idx = landmarks[8];
      const mx = sx((t.x + idx.x) / 2);
      const my = sy((t.y + idx.y) / 2);
      ctx.beginPath();
      ctx.arc(mx, my, 16, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(80, 220, 255, 0.9)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  /** Resize canvas to match window dimensions. Call on window resize. */
  resize(width: number, height: number): void {
    this.canvas.width = width;
    this.canvas.height = height;
  }

  private coverOffsets(
    vw: number, vh: number,
    sw: number, sh: number,
  ): { ox: number; oy: number; rw: number; rh: number } {
    const videoAspect = vw / vh;
    const screenAspect = sw / sh;
    let rw: number, rh: number, ox: number, oy: number;

    if (screenAspect > videoAspect) {
      // Screen is wider → fit width, crop top/bottom
      rw = sw;
      rh = sw / videoAspect;
      ox = 0;
      oy = (sh - rh) / 2;
    } else {
      // Screen is taller → fit height, crop left/right
      rh = sh;
      rw = sh * videoAspect;
      ox = (sw - rw) / 2;
      oy = 0;
    }

    return { ox, oy, rw, rh };
  }
}
