import { Box, Cpu, Gauge, Layers, SlidersHorizontal, Webhook } from 'lucide-react';
import type { CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/layout/PageHeader';
import { Badge, Button, Card, EmptyState, ToggleField } from '../../components/ui';
import { CameraStage } from '../../components/vision/CameraStage';
import { ObjectResults } from '../../components/vision/ObjectResults';
import { RuntimeList } from '../../components/vision/RuntimeList';
import { useSettings } from '../../hooks/useSettings';
import { useVision } from '../../hooks/useVision';
import { MODULE_META } from '../../vision/moduleMeta';
import { RUNTIME_VERSIONS } from '../../vision/models';

const FEATURES = [
  {
    icon: Webhook,
    title: 'Off the main thread',
    text: 'The engine transfers an ImageBitmap to a Web Worker, where a 640-px JPEG is encoded and decoded by OpenCV in Python.',
  },
  {
    icon: Cpu,
    title: 'Python + OpenCV DNN',
    text: 'NanoDet runs in Python via OpenCV DNN inside Pyodide (WebAssembly) — no ONNX Runtime Web and no WebGPU requirement.',
  },
  {
    icon: Layers,
    title: '80 COCO classes',
    text: 'Class-wise non-maximum suppression turns 3,549 anchor predictions into clean boxes with confidence scores.',
  },
  {
    icon: Gauge,
    title: '416 × 416 input',
    text: 'NanoDet letterboxes RGB frames to 416 × 416 with zero padding and ImageNet mean/std normalisation in Python.',
  },
];

export function ObjectView() {
  const navigate = useNavigate();
  const { snapshot } = useVision();
  const { settings, updateObject } = useSettings();
  const meta = MODULE_META.object;
  const object = settings.object;
  const runtime = snapshot.modules.object;
  const cameraRunning = snapshot.camera.status === 'running';
  const categories = snapshot.stats.categories;

  return (
    <div className="page">
      <PageHeader
        eyebrow={
          <Badge tone="success" dot>
            {meta.modelName}
          </Badge>
        }
        title="Object Detection"
        description="NanoDet-m-plus detects 80 COCO object classes in a Python worker (Pyodide + OpenCV DNN), with every frame processed locally."
        actions={
          <Button variant="secondary" icon={SlidersHorizontal} onClick={() => navigate('/settings')}>
            Configure
          </Button>
        }
      />

      <div className="workspace">
        <div className="workspace__primary">
          <CameraStage idleHint="Object detection starts automatically once the stream is live." />

          <Card
            title="Inside the object pipeline"
            subtitle="A single ONNX model executed by OpenCV DNN inside Python in a Web Worker keeps the interface responsive."
            icon={<Box size={18} aria-hidden="true" />}
          >
            <div className="feature-grid">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <div key={feature.title} className="feature-tile">
                    <span className="feature-tile__icon" aria-hidden="true">
                      <Icon size={17} />
                    </span>
                    <p className="feature-tile__title">{feature.title}</p>
                    <p className="feature-tile__text">{feature.text}</p>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card
            title="Object categories in frame"
            subtitle="Grouped from the latest NanoDet result."
            icon={<Layers size={18} aria-hidden="true" />}
            actions={<Badge tone={categories.length > 0 ? 'success' : 'neutral'}>{categories.length} found</Badge>}
          >
            {categories.length === 0 ? (
              <EmptyState
                compact
                icon={Box}
                title={cameraRunning && object.enabled ? 'No objects detected yet' : 'No object data'}
                description={
                  cameraRunning && object.enabled
                    ? 'Point the camera at a cup, laptop, chair, bottle or any other everyday object.'
                    : 'Start the camera with object detection enabled to see detected COCO categories.'
                }
              />
            ) : (
              <div className="category-grid">
                {categories.map((category) => (
                  <div key={category.name} className="category-tile">
                    <span className="category-tile__dot" style={{ background: object.color }} aria-hidden="true" />
                    <span className="category-tile__name">{category.name}</span>
                    <span className="category-tile__count">×{category.count}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <aside className="workspace__side">
          <Card
            title="Objects in frame"
            subtitle="Live NanoDet detections with confidence, IDs and motion."
            icon={<Box size={18} aria-hidden="true" />}
            actions={<Badge tone={snapshot.stats.objects > 0 ? 'success' : 'neutral'}>{snapshot.stats.objects}</Badge>}
          >
            <ObjectResults />
          </Card>

          <Card
            title="Object module"
            subtitle="Control the NanoDet pipeline and inspect its runtime."
            icon={<SlidersHorizontal size={18} aria-hidden="true" />}
          >
            <div className="stack-md">
              <ToggleField
                label="Object detection"
                description="Toggle live without restarting the camera — the Python runtime stays warm."
                checked={object.enabled}
                onChange={(enabled) => updateObject({ enabled })}
              />
              <div className="card-divider" />
              <dl className="kv-grid">
                <div>
                  <dt>Confidence</dt>
                  <dd>{object.threshold.toFixed(2)}</dd>
                </div>
                <div>
                  <dt>Frequency</dt>
                  <dd>{object.frequencyHz} Hz</dd>
                </div>
                <div>
                  <dt>NMS IoU</dt>
                  <dd>{object.nmsIou.toFixed(2)}</dd>
                </div>
                <div>
                  <dt>Overlay</dt>
                  <dd>
                    <span className="inline-swatch" style={{ background: object.color } as CSSProperties} />
                    {object.color.toUpperCase()}
                  </dd>
                </div>
              </dl>
              <div className="card-divider" />
              <RuntimeList moduleIds={['object']} />
            </div>
          </Card>

          <Card title="Model details" icon={<Cpu size={18} aria-hidden="true" />} className="detail-card">
            <dl className="detail-list">
              <div>
                <dt>Model</dt>
                <dd>object_detection_nanodet_2022nov.onnx</dd>
              </div>
              <div>
                <dt>Input / output</dt>
                <dd>[1,3,416,416] → 3 heads (3,549 anchors × 80 classes)</dd>
              </div>
              <div>
                <dt>Classes</dt>
                <dd>80 COCO categories</dd>
              </div>
              <div>
                <dt>Runtime</dt>
                <dd>
                  {cameraRunning && runtime.state === 'ready'
                    ? `${runtime.backend} · OpenCV DNN`
                    : `Pyodide ${RUNTIME_VERSIONS.pyodide} · OpenCV ${RUNTIME_VERSIONS.opencv} (WASM)`}
                </dd>
              </div>
              <div>
                <dt>License</dt>
                <dd>Apache-2.0 (NanoDet · OpenCV Zoo)</dd>
              </div>
            </dl>
          </Card>
        </aside>
      </div>
    </div>
  );
}
