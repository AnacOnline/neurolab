import type { VisionSettings } from './settings';
import type { Box, FrameResults, HandDetection, Point } from './types';

export interface RenderInput {
  results: FrameResults;
  settings: VisionSettings;
  videoWidth: number;
  videoHeight: number;
  /** Whether the hand pipeline should be drawn (enabled hand module). */
  showHands: boolean;
  /** Whether gesture labels should be drawn (enabled gesture module). */
  showGestures: boolean;
}

/** YuNet returns 5 key points per face: right eye, left eye, nose tip, right mouth corner, left mouth corner. */
const FACE_LANDMARK_COUNT = 5;

/** Index pair describing a landmark connection. */
interface Connection {
  start: number;
  end: number;
}

/** The two drawn face lines: eye line (0–1) and mouth line (3–4). */
const FACE_CONNECTIONS: Connection[] = [
  { start: 0, end: 1 },
  { start: 3, end: 4 },
];

/** 21-point hand skeleton: wrist, thumb, index, middle, ring and pinky. */
const HAND_CONNECTIONS: Connection[] = [
  { start: 0, end: 1 },
  { start: 1, end: 2 },
  { start: 2, end: 3 },
  { start: 3, end: 4 },
  { start: 0, end: 5 },
  { start: 5, end: 6 },
  { start: 6, end: 7 },
  { start: 7, end: 8 },
  { start: 5, end: 9 },
  { start: 9, end: 10 },
  { start: 10, end: 11 },
  { start: 11, end: 12 },
  { start: 9, end: 13 },
  { start: 13, end: 14 },
  { start: 14, end: 15 },
  { start: 15, end: 16 },
  { start: 13, end: 17 },
  { start: 17, end: 18 },
  { start: 18, end: 19 },
  { start: 19, end: 20 },
  { start: 0, end: 17 },
];

/** 33-point body skeleton: face, shoulders, arms, hips, legs and feet. */
const POSE_CONNECTIONS: Connection[] = [
  { start: 0, end: 1 },
  { start: 1, end: 2 },
  { start: 2, end: 3 },
  { start: 3, end: 7 },
  { start: 0, end: 4 },
  { start: 4, end: 5 },
  { start: 5, end: 6 },
  { start: 6, end: 8 },
  { start: 9, end: 10 },
  { start: 11, end: 12 },
  { start: 11, end: 13 },
  { start: 13, end: 15 },
  { start: 15, end: 17 },
  { start: 15, end: 19 },
  { start: 15, end: 21 },
  { start: 17, end: 19 },
  { start: 12, end: 14 },
  { start: 14, end: 16 },
  { start: 16, end: 18 },
  { start: 16, end: 20 },
  { start: 16, end: 22 },
  { start: 18, end: 20 },
  { start: 11, end: 23 },
  { start: 12, end: 24 },
  { start: 23, end: 24 },
  { start: 23, end: 25 },
  { start: 24, end: 26 },
  { start: 25, end: 27 },
  { start: 26, end: 28 },
  { start: 27, end: 29 },
  { start: 28, end: 30 },
  { start: 29, end: 31 },
  { start: 30, end: 32 },
  { start: 27, end: 31 },
  { start: 28, end: 32 },
];

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) {
    return `rgba(255, 255, 255, ${alpha})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

interface ScreenBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface ChipResult {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Draw the latest detections on the overlay canvas.
 * The canvas is expected to be sized in device pixels (CSS size × DPR);
 * geometry is mapped from video pixels to canvas pixels, with optional mirroring.
 */
export function renderOverlay(canvas: HTMLCanvasElement, input: RenderInput): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const { results, settings, videoWidth, videoHeight } = input;
  if (videoWidth <= 0 || videoHeight <= 0 || canvas.width === 0 || canvas.height === 0) return;

  const cssWidth = canvas.clientWidth || canvas.width;
  const k = canvas.width / cssWidth; // device-pixel scale factor (≈ devicePixelRatio)
  const scaleX = canvas.width / videoWidth;
  const scaleY = canvas.height / videoHeight;

  const mapX = (x: number): number => (settings.mirror ? canvas.width - x * scaleX : x * scaleX);
  const mapY = (y: number): number => y * scaleY;

  const mapBox = (box: Box): ScreenBox => {
    const x1 = mapX(box.x);
    const x2 = mapX(box.x + box.width);
    const y1 = mapY(box.y);
    const y2 = mapY(box.y + box.height);
    return {
      left: Math.min(x1, x2),
      top: Math.min(y1, y2),
      width: Math.abs(x2 - x1),
      height: Math.abs(y2 - y1),
    };
  };

  const drawConnections = (connections: Connection[], points: Point[], color: string, lineWidth: number, alpha = 1): void => {
    if (points.length === 0) return;
    ctx.save();
    ctx.strokeStyle = hexToRgba(color, alpha);
    ctx.lineWidth = lineWidth * k;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (const connection of connections) {
      const start = points[connection.start];
      const end = points[connection.end];
      if (!start || !end) continue;
      if ((start.visibility ?? 1) < 0.5 || (end.visibility ?? 1) < 0.5) continue;
      ctx.moveTo(mapX(start.x), mapY(start.y));
      ctx.lineTo(mapX(end.x), mapY(end.y));
    }
    ctx.stroke();
    ctx.restore();
  };

  const drawPoints = (
    points: Point[],
    color: string,
    radius: number,
    options: { skipIndices?: Set<number>; alpha?: number; onlyVisible?: boolean } = {},
  ): void => {
    ctx.save();
    for (let i = 0; i < points.length; i += 1) {
      if (options.skipIndices?.has(i)) continue;
      const point = points[i];
      if (options.onlyVisible && (point.visibility ?? 1) < 0.5) continue;
      ctx.beginPath();
      ctx.arc(mapX(point.x), mapY(point.y), radius * k, 0, Math.PI * 2);
      ctx.fillStyle = hexToRgba(color, options.alpha ?? 1);
      ctx.fill();
    }
    ctx.restore();
  };

  const drawBox = (box: ScreenBox, color: string): void => {
    ctx.save();
    roundRectPath(ctx, box.left, box.top, box.width, box.height, 8 * k);
    ctx.lineWidth = 2 * k;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.restore();
  };

  const drawChip = (text: string, anchorX: number, anchorY: number, background: string, foreground: string): ChipResult => {
    ctx.save();
    ctx.font = `600 ${12 * k}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
    const paddingX = 8 * k;
    const height = 22 * k;
    const textWidth = ctx.measureText(text).width;
    const width = textWidth + paddingX * 2;
    const x = Math.min(Math.max(0, anchorX), Math.max(0, canvas.width - width));
    const y = Math.min(Math.max(0, anchorY), Math.max(0, canvas.height - height));

    roundRectPath(ctx, x, y, width, height, 6 * k);
    ctx.fillStyle = background;
    ctx.fill();
    ctx.fillStyle = foreground;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + paddingX, y + height / 2 + 0.5 * k);
    ctx.restore();

    return { x, y, width, height };
  };

  /**
   * Draw the main label chip above the box and optional extra chips to its right
   * (or under it when there is no room), keeping everything inside the canvas.
   */
  const drawLabels = (box: ScreenBox, main: { text: string; color: string }, extras: Array<{ text: string; color: string }> = []): void => {
    const gap = 4 * k;
    let y = box.top - 22 * k - gap;
    if (y < 4 * k) y = box.top + gap;

    let cursorX = box.left;
    const first = drawChip(main.text, cursorX, y, main.color, '#07101f');
    cursorX = first.x + first.width + gap;

    for (const extra of extras) {
      const estimate = 8 * k * 2 + extra.text.length * 7.5 * k;
      if (cursorX + estimate > canvas.width) {
        cursorX = box.left;
        y = first.y + first.height + gap;
      }
      const chip = drawChip(extra.text, cursorX, y, extra.color, '#07101f');
      cursorX = chip.x + chip.width + gap;
    }
  };

  const confidenceText = (score: number): string => (settings.showConfidence ? ` · ${Math.round(score * 100)}%` : '');
  const idText = (id: number): string => (settings.showIds ? ` #${id}` : '');
  const landmarkColor = '#ffffff';

  /* ---------------------------- Objects ---------------------------- */
  for (const object of results.object) {
    const box = mapBox(object.box);
    const color = settings.object.color;
    if (settings.showBoxes) {
      drawBox(box, color);
      drawLabels(box, {
        text: `${object.className}${idText(object.id)}${confidenceText(object.score)}`,
        color,
      });
    }
  }

  /* ----------------------------- Poses ----------------------------- */
  for (const pose of results.pose) {
    const box = mapBox(pose.box);
    const color = settings.pose.color;
    if (settings.showLandmarks) {
      drawConnections(POSE_CONNECTIONS, pose.landmarks, color, 2.4, 0.9);
      drawPoints(pose.landmarks, color, 3, { onlyVisible: true });
    }
    if (settings.showBoxes) {
      drawBox(box, color);
      drawLabels(box, {
        text: `Pose${idText(pose.id)}${confidenceText(pose.score)}${pose.posture !== 'Unknown' ? ` · ${pose.posture}` : ''}`,
        color,
      });
    }
  }

  /* ----------------------------- Faces ----------------------------- */
  for (const face of results.face) {
    const box = mapBox(face.box);
    const color = settings.face.color;
    if (settings.showLandmarks) {
      drawConnections(FACE_CONNECTIONS, face.landmarks, color, 1.6, 0.9);
      drawPoints(face.landmarks.slice(0, FACE_LANDMARK_COUNT), landmarkColor, 3, { alpha: 0.95 });
    }
    if (settings.showBoxes) {
      drawBox(box, color);
      drawLabels(box, {
        text: `Face${idText(face.id)}${confidenceText(face.score)} · ${face.orientation}`,
        color,
      });
    }
  }

  /* ----------------------------- Hands ----------------------------- */
  for (const hand of results.hand) {
    const box = mapBox(hand.box);
    const color = settings.hand.color;
    const gestureColor = settings.gesture.color;

    if (input.showHands && settings.showLandmarks) {
      drawConnections(HAND_CONNECTIONS, hand.landmarks, color, 2.2, 0.95);
      drawPoints(hand.landmarks, color, 2.8);
    }

    if (input.showHands && settings.showBoxes) {
      const extras: Array<{ text: string; color: string }> = [];
      if (input.showGestures && hand.gesture !== 'None') {
        extras.push({ text: hand.gesture, color: gestureColor });
      }
      const handName = hand.handedness === 'Unknown' ? 'Hand' : `${hand.handedness} hand`;
      drawLabels(
        box,
        {
          text: `${handName}${idText(hand.id)}${confidenceText(hand.score)} · ${hand.fingers} finger${hand.fingers === 1 ? '' : 's'}`,
          color,
        },
        extras,
      );
    } else if (!input.showHands && input.showGestures && hand.gesture !== 'None') {
      // Hand module hidden but gesture recognition enabled: only show the gesture chip.
      drawLabels(box, { text: hand.gesture, color: gestureColor });
    }
  }
}

/** Convenience helper for views listing gestures of the current frame. */
export function collectGestures(hands: HandDetection[]): string[] {
  const unique = new Set<string>();
  for (const hand of hands) {
    if (hand.gesture !== 'None') unique.add(hand.gesture);
  }
  return [...unique];
}
