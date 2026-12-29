import { ArrowDownRight } from 'lucide-react'

const PIPELINE_STEPS = [
  {
    num: 'I',
    title: 'Video Ingest',
    spec: 'MP4 · AVI · MOV · MKV',
    detail: 'Multipart upload validated to 50 MB max',
  },
  {
    num: 'II',
    title: 'YOLOX-Nano Detection',
    spec: '416 × 416 ONNX',
    detail: 'CPUExecutionProvider · conf ≥ 0.35 · NMS 0.30',
  },
  {
    num: 'III',
    title: 'SORT Association',
    spec: 'Kalman + Hungarian',
    detail: 'IoU ≥ 0.30 · min_hits 3 · max_age 15',
  },
  {
    num: 'IV',
    title: 'Annotated Export',
    spec: 'MP4 Stream / Blob',
    detail: 'Real bounding boxes, labels & track IDs',
  },
]

export default function Hero({ hasResult }) {
  return (
    <section id="top" className="hero">
      <div className="container hero__grid">
        <div className="hero__content reveal-up">
          <div className="eyebrow">
            <span className="eyebrow__rule" aria-hidden="true" />
            <span>COMPUTER VISION WORKSPACE</span>
            <span className="eyebrow__sep">/</span>
            <span>ISSUE 04</span>
          </div>

          <h1 className="hero__title">
            See every <em>movement</em>.<br />
            Track every object.
          </h1>

          <p className="hero__description">
            An intelligent computer-vision workspace for real-time object detection
            and multi-object tracking. Upload footage, run frame-by-frame YOLOX-Nano
            inference with SORT association, and inspect the annotated sequence directly
            from the FastAPI backend.
          </p>

          <div className="hero__actions">
            <a href="#workspace" className="btn btn--primary">
              <span>Open workspace</span>
              <ArrowDownRight size={16} aria-hidden="true" />
            </a>
            {hasResult && (
              <a href="#screening" className="btn btn--ghost">
                <span>Jump to latest output</span>
              </a>
            )}
          </div>

          <dl className="hero__meta">
            <div>
              <dt>Detector</dt>
              <dd>YOLOX-Nano (COCO 80)</dd>
            </div>
            <div>
              <dt>Tracker</dt>
              <dd>SORT · Kalman Filter</dd>
            </div>
            <div>
              <dt>Endpoint</dt>
              <dd>FastAPI · 127.0.0.1:8000</dd>
            </div>
          </dl>
        </div>

        <aside className="hero__plate reveal-up reveal-delay-1" aria-label="Processing pipeline schematic">
          <div className="plate-frame">
            <span className="tick tick--tl" aria-hidden="true" />
            <span className="tick tick--tr" aria-hidden="true" />
            <span className="tick tick--bl" aria-hidden="true" />
            <span className="tick tick--br" aria-hidden="true" />

            <div className="plate-header">
              <span>FIG. 01 — INFERENCE PIPELINE</span>
              <span className="plate-header__tag">LIVE API</span>
            </div>

            <div className="plate-diagram">
              <div className="schematic-grid" aria-hidden="true">
                <svg viewBox="0 0 360 118" width="100%" className="schematic-svg">
                  <line x1="0" y1="29" x2="360" y2="29" className="svg-rule" />
                  <line x1="0" y1="59" x2="360" y2="59" className="svg-rule" />
                  <line x1="0" y1="89" x2="360" y2="89" className="svg-rule" />
                  <line x1="90" y1="0" x2="90" y2="118" className="svg-rule" />
                  <line x1="180" y1="0" x2="180" y2="118" className="svg-rule" />
                  <line x1="270" y1="0" x2="270" y2="118" className="svg-rule" />

                  <path d="M 38 78 Q 108 58 178 46 T 322 36" className="svg-path" />
                  <path d="M 60 32 Q 130 68 202 74 T 308 82" className="svg-path svg-path--muted" />

                  <rect x="28" y="64" width="22" height="28" className="svg-box svg-box--accent" />
                  <rect x="167" y="32" width="24" height="30" className="svg-box svg-box--accent" />
                  <rect x="309" y="22" width="26" height="30" className="svg-box svg-box--accent" />

                  <rect x="190" y="62" width="22" height="24" className="svg-box" />
                  <circle cx="39" cy="78" r="2.5" className="svg-node" />
                  <circle cx="179" cy="47" r="2.5" className="svg-node" />
                  <circle cx="322" cy="37" r="2.5" className="svg-node" />
                  <text x="28" y="59" className="svg-label">T-2</text>
                  <text x="167" y="27" className="svg-label">T-1</text>
                  <text x="309" y="17" className="svg-label svg-label--accent">T0 · ID</text>
                </svg>
              </div>

              <ol className="pipeline-list">
                {PIPELINE_STEPS.map((step) => (
                  <li key={step.num} className="pipeline-item">
                    <span className="pipeline-item__num">{step.num}</span>
                    <div className="pipeline-item__body">
                      <div className="pipeline-item__top">
                        <span className="pipeline-item__title">{step.title}</span>
                        <span className="pipeline-item__spec">{step.spec}</span>
                      </div>
                      <p className="pipeline-item__detail">{step.detail}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </aside>
      </div>
    </section>
  )
}

