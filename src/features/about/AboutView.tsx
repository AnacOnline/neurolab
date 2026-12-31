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
    text: 'A requestAnimationFrame loop computes which pipelines are due at their configured maximum rate and batches them into one job for the Python worker.',
  },
  {
    title: 'Infer in Python',
    text: 'A Web Worker boots Pyodide (Python 3.14 in WebAssembly) with OpenCV and six ONNX models. Inference, tracking, gestures and posture all run in Python; TypeScript only captures frames, forwards thresholds and draws overlays.',
  },
  {
    title: 'Track',
    text: 'Inside Python, detections pass through an IoU + center-distance tracker that smooths boxes, estimates velocity and keeps stable IDs.',
  },
  {
    title: 'Render & report',
    text: 'A Canvas 2D overlay redraws on every animation frame while React receives throttled snapshots of runtime states, Python timings and live statistics.',
  },
];

const MODELS = [
  {
    module: 'Face',
    model: 'YuNet (OpenCV FaceDetectorYN)',
    files: 'public/models/face_detection_yunet_2023mar.onnx',
    license: 'MIT',
  },
  {
    module: 'Hand',
    model: 'MediaPipe Palm Detection + Hand Pose (OpenCV DNN)',
    files: 'public/models/palm_detection_mediapipe_2023feb.onnx · handpose_estimation_mediapipe_2023feb.onnx',
    license: 'Apache-2.0',
  },
  {
    module: 'Gesture',
    model: 'Geometric rule classifier in Python on 21 hand landmarks (no model file)',
    files: 'python/neurolab/gestures.py',
    license: 'Project code',
  },
  {
    module: 'Object',
    model: 'NanoDet-m-plus 1.5× (COCO 80 classes), OpenCV DNN',
    files: 'public/models/object_detection_nanodet_2022nov.onnx',
    license: 'Apache-2.0',
  },
  {
    module: 'Pose',
    model: 'MediaPipe Person Detection + Pose Estimation (OpenCV DNN)',
    files: 'public/models/person_detection_mediapipe_2023mar.onnx · pose_estimation_mediapipe_2023mar.onnx',
    license: 'Apache-2.0',
  },
  {
    module: 'Runtime',
    model: 'Pyodide 314.0.8 (Python 3.14.2) · OpenCV 4.11.0 · NumPy 2.4.6 · Python archive neurolab.zip',
    files: 'public/vendor/pyodide/ · public/python/neurolab.zip',
    license: 'MPL-2.0 · Apache-2.0 · BSD-3-Clause',
  },
];

const TECH_STACK = [
  'React 19',
  'TypeScript',
  'Vite 8',
  'Pyodide 314.0.8',
  'Python 3.14',
  'OpenCV 4.11',
  'NumPy 2.4',
  'WebAssembly',
  'Web Workers',
  'Canvas 2D',
  'getUserMedia',
  'HashRouter',
  'localStorage',
];

const BROWSER_POINTS = [
  'Camera access needs a secure context: HTTPS (GitHub Pages) or http://localhost.',
  'If the camera is busy, missing or blocked, the stage explains exactly how to fix it.',
  'The first run downloads about 26 MB of Pyodide/OpenCV WASM assets and 28 MB of ONNX models from this site; the browser caches them afterwards.',
  'All inference is single-threaded WebAssembly, so expect a few processed frames per second when every module is enabled. A desktop Chromium, Firefox or Safari browser with module workers is recommended.',
  'All asset URLs are relative and routing is hash-based, so the app works from the /neurolab/ project sub-path.',
  'No backend, no server-side Python, no cloud AI APIs, no cookies and no analytics.',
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
              <Check size={15} aria-hidden="true" /> Camera frames, landmarks and Python inference results never leave this tab.
            </li>
            <li>
              <Check size={15} aria-hidden="true" /> Model weights, the Python package and WASM runtimes are local, same-origin, pinned assets.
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
            About 28 MB of model weights, 26 MB of Pyodide/OpenCV WASM assets and a 30 kB Python archive ship with the
            static site. Assets are cached by the browser after the first load; logs, settings and inference never leave
            the page.
          </p>
          <p>
            <Sparkles size={14} aria-hidden="true" />
            Credits: OpenCV Zoo models (YuNet MIT; MediaPipe &amp; NanoDet Apache-2.0) · MediaPipe © Google LLC
            (Apache-2.0) · Pyodide (MPL-2.0) · OpenCV (Apache-2.0) · NumPy (BSD-3-Clause) · React (MIT) · Vite (MIT). A
            project-wide license for NeuroLab has not been selected yet.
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
