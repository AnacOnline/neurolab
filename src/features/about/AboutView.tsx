import {
  Check,
  Cpu,
  ExternalLink,
  Globe,
  Layers,
  Lock,
  Monitor,
  ShieldCheck,
  Sparkles,
  Workflow,
} from 'lucide-react';
import { BrandMark } from '../../components/layout/BrandMark';
import { PageHeader } from '../../components/layout/PageHeader';
import { Badge, Card } from '../../components/ui';

const PIPELINE_STEPS: Array<{ title: string; text: string }> = [
  {
    title: 'Capture',
    text: 'getUserMedia streams frames into a single engine-owned hidden <video> element; views share the same MediaStream for preview.',
  },
  {
    title: 'Schedule',
    text: 'A requestAnimationFrame loop ticks each enabled pipeline at its own target rate, skipping models that are still busy.',
  },
  {
    title: 'Infer locally',
    text: 'MediaPipe runs on the GPU delegate with CPU fallback. YOLOX runs in a Web Worker via ONNX Runtime Web (WebGPU, then WASM SIMD).',
  },
  {
    title: 'Track',
    text: 'Raw detections pass through an IoU + center-distance tracker that smooths boxes, estimates velocity and keeps stable IDs.',
  },
  {
    title: 'Render & report',
    text: 'A Canvas 2D overlay redraws on every animation frame while React receives throttled snapshots for live statistics.',
  },
];

const MODELS = [
  {
    module: 'Face',
    model: 'MediaPipe Face Landmarker + BlazeFace short-range',
    files: 'public/models/face_landmarker.task · blaze_face_short_range.tflite',
    license: 'Apache-2.0',
  },
  {
    module: 'Hand',
    model: 'MediaPipe Hand Landmarker',
    files: 'public/models/hand_landmarker.task',
    license: 'Apache-2.0',
  },
  {
    module: 'Gesture',
    model: 'Geometric rule classifier on 21 hand landmarks (no model file)',
    files: 'src/vision/detectors/gesture-detector.ts',
    license: 'Project code',
  },
  {
    module: 'Object',
    model: 'YOLOX-Tiny (COCO 80 classes) on ONNX Runtime Web 1.31.1',
    files: 'public/models/yolox_tiny.onnx',
    license: 'Apache-2.0 · ORT MIT',
  },
  {
    module: 'Pose',
    model: 'MediaPipe Pose Landmarker Lite',
    files: 'public/models/pose_landmarker_lite.task',
    license: 'Apache-2.0',
  },
  {
    module: 'Runtime',
    model: 'MediaPipe Tasks Vision 1.5.0 WASM · ONNX Runtime Web WASM/WebGPU',
    files: 'public/vendor/mediapipe/ · public/vendor/ort/',
    license: 'Apache-2.0 · MIT',
  },
];

const TECH_STACK = [
  'React 19',
  'TypeScript',
  'Vite 8',
  'MediaPipe Tasks Vision 1.5.0',
  'ONNX Runtime Web 1.31.1',
  'YOLOX-Tiny',
  'WebGPU → WASM',
  'Web Workers',
  'Canvas 2D',
  'getUserMedia',
  'HashRouter',
  'localStorage',
];

const BROWSER_POINTS = [
  'Camera access needs a secure context: HTTPS (GitHub Pages) or http://localhost.',
  'If the camera is busy, missing or blocked, the stage explains exactly how to fix it.',
  'Chrome or Edge on desktop is recommended: WebGPU speeds up YOLOX and GPU delegates speed up MediaPipe.',
  'Without WebGPU, YOLOX falls back to single-threaded WASM SIMD automatically (GitHub Pages sends no COOP/COEP headers).',
  'All asset URLs are relative and routing is hash-based, so the app works from the /neurolab/ project sub-path.',
  'No backend, no Python at runtime, no cloud AI APIs, no cookies and no analytics.',
];

export function AboutView() {
  return (
    <div className="page about-page">
      <PageHeader
        eyebrow={
          <Badge tone="accent" dot>
            NeuroLab AI Vision · preview
          </Badge>
        }
        title="About NeuroLab"
        description="A local-first AI laboratory that runs real computer-vision models entirely in the browser — open, inspectable and private by construction."
        actions={
          <a
            className="btn btn--secondary btn--md"
            href="https://github.com/AnacOnline/neurolab"
            target="_blank"
            rel="noreferrer"
          >
            <ExternalLink size={16} className="btn__icon" aria-hidden="true" />
            <span className="btn__label">View repository</span>
          </a>
        }
      />

      <section className="about-hero">
        <div className="about-hero__brand">
          <BrandMark size={58} />
          <div>
            <h2 className="about-hero__title">NeuroLab</h2>
            <p className="about-hero__text">
              AI Vision is the flagship application of NeuroLab: five detection modules on one webcam stream, built to be
              readable, reusable and completely static. Every lab under <code>computer-vision/</code>,{' '}
              <code>machine-learning/</code>, <code>deep-learning/</code> and <code>reinforcement-learning/</code> grows
              around the same local-first principles.
            </p>
          </div>
        </div>
        <div className="about-hero__badges">
          <Badge tone="success" dot>
            100% client-side
          </Badge>
          <Badge tone="info" dot>
            Real models · no simulations
          </Badge>
          <Badge tone="violet" dot>
            Static GitHub Pages build
          </Badge>
        </div>
      </section>

      <div className="about-grid">
        <Card
          title="Privacy & security"
          subtitle="There is no server component, so camera data has nowhere to go."
          icon={<ShieldCheck size={18} aria-hidden="true" />}
        >
          <ul className="check-list">
            <li>
              <Check size={15} aria-hidden="true" /> Camera frames, landmarks and embeddings are never uploaded.
            </li>
            <li>
              <Check size={15} aria-hidden="true" /> Model weights and WASM runtimes are local, same-origin, pinned assets.
            </li>
            <li>
              <Check size={15} aria-hidden="true" /> Nothing is recorded by default — there is no recording feature.
            </li>
            <li>
              <Check size={15} aria-hidden="true" /> Settings live in localStorage under a single documented key.
            </li>
            <li>
              <Lock size={15} aria-hidden="true" /> Optional biometric profiles are not implemented; if added later they
              will be opt-in and IndexedDB-only.
            </li>
          </ul>
        </Card>

        <Card
          title="How inference works"
          subtitle="The React views never talk to a model directly."
          icon={<Workflow size={18} aria-hidden="true" />}
        >
          <ol className="pipeline-steps">
            {PIPELINE_STEPS.map((step, index) => (
              <li key={step.title} className="pipeline-step">
                <span className="pipeline-step__index" aria-hidden="true">
                  {index + 1}
                </span>
                <div>
                  <p className="pipeline-step__title">{step.title}</p>
                  <p className="pipeline-step__text">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      <Card
        title="Models & runtimes"
        subtitle="Every file is version-pinned, checked by SHA-256 and served from this site."
        icon={<Layers size={18} aria-hidden="true" />}
      >
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Module</th>
                <th>What runs</th>
                <th>Local assets</th>
                <th>License</th>
              </tr>
            </thead>
            <tbody>
              {MODELS.map((row) => (
                <tr key={row.module}>
                  <td>
                    <span className="table-module">{row.module}</span>
                  </td>
                  <td>{row.model}</td>
                  <td>
                    <code>{row.files}</code>
                  </td>
                  <td>{row.license}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="table-notes">
          <p>
            <Cpu size={14} aria-hidden="true" />
            About 38 MB of model weights and 44 MB of WASM runtimes ship with the static site. Assets are cached by the
            browser after the first load; logs, settings and inference never leave the page.
          </p>
          <p>
            <Sparkles size={14} aria-hidden="true" />
            Credits: MediaPipe © Google LLC (Apache-2.0) · YOLOX © Megvii Technology (Apache-2.0) · ONNX Runtime ©
            Microsoft (MIT) · React (MIT) · Vite (MIT). A project-wide license for NeuroLab has not been selected yet.
          </p>
        </div>
      </Card>

      <div className="about-grid">
        <Card
          title="Requirements & browser support"
          subtitle="What to expect when running the app."
          icon={<Monitor size={18} aria-hidden="true" />}
        >
          <ul className="check-list check-list--plain">
            {BROWSER_POINTS.map((point) => (
              <li key={point}>
                <Globe size={15} aria-hidden="true" /> {point}
              </li>
            ))}
          </ul>
        </Card>

        <Card
          title="Technology"
          subtitle="Small, modern, standards-based stack."
          icon={<Layers size={18} aria-hidden="true" />}
        >
          <div className="tech-grid">
            {TECH_STACK.map((tech) => (
              <span key={tech} className="tech-chip">
                {tech}
              </span>
            ))}
          </div>
          <div className="card-divider" />
          <p className="fine-print">
            Repository layout: the AI Vision app lives at the root (<code>src/</code>, <code>public/</code>) while lab
            documentation lives in <code>computer-vision/</code>, <code>machine-learning/</code>,{' '}
            <code>deep-learning/</code>, <code>reinforcement-learning/</code>, <code>experiments/</code> and{' '}
            <code>docs/</code>. Deployment runs through GitHub Actions on pushes to <code>main</code>.
          </p>
        </Card>
      </div>
    </div>
  );
}
