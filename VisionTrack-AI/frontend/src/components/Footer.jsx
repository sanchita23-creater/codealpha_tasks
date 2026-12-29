export default function Footer() {
  return (
    <footer className="colophon">
      <div className="container colophon__inner">
        <div className="colophon__left">
          <span className="colophon__brand">VisionTrack AI</span>
          <span className="colophon__sep" aria-hidden="true">/</span>
          <span>Object Detection &amp; Multi-Object Tracking Studio</span>
        </div>
        <div className="colophon__right">
          <span>YOLOX-Nano ONNX</span>
          <span aria-hidden="true">·</span>
          <span>SORT Kalman Tracker</span>
          <span aria-hidden="true">·</span>
          <span>FastAPI Backend</span>
        </div>
      </div>
    </footer>
  )
}

