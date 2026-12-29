import { useEffect, useState } from 'react'
import { Play, AlertCircle, CheckCircle2, RotateCcw } from 'lucide-react'
import { formatElapsed } from '../utils/format.js'

export default function ProcessingPanel({
  uploadedInfo,
  processStatus,
  processError,
  result,
  onProcess,
  onReset,
}) {
  const [elapsed, setElapsed] = useState(0)

  const isReady = Boolean(uploadedInfo)
  const isProcessing = processStatus === 'processing'
  const isDone = processStatus === 'done' && Boolean(result)

  useEffect(() => {
    if (!isProcessing) {
      setElapsed(0)
      return undefined
    }
    const startedAt = Date.now()
    const timer = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAt) / 1000))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [isProcessing])

  return (
    <div className={`control-plate ${isReady ? 'is-ready' : 'is-locked'}`}>
      <div className="control-plate__header">
        <span className="mono-label">STAGE B · INFERENCE CONTROL</span>
        <span className={`state-tag state-tag--${isProcessing ? 'active' : isDone ? 'done' : isReady ? 'ready' : 'idle'}`}>
          {isProcessing
            ? 'PROCESSING'
            : isDone
            ? 'COMPLETE'
            : isReady
            ? 'READY'
            : 'AWAITING UPLOAD'}
        </span>
      </div>

      {!isReady ? (
        <div className="control-plate__empty">
          <p>
            Processing controls unlock once a video has been uploaded to the backend.
          </p>
          <span className="mono-label">POST /process/&#123;filename&#125;</span>
        </div>
      ) : (
        <div className="control-plate__body">
          <dl className="spec-list">
            <div>
              <dt>Server filename</dt>
              <dd className="mono-ellipsis" title={uploadedInfo.filename}>
                {uploadedInfo.filename}
              </dd>
            </div>
            <div>
              <dt>Payload size</dt>
              <dd>
                {uploadedInfo.size_mb} MB{' '}
                <span className="spec-muted">
                  ({uploadedInfo.size_bytes?.toLocaleString()} bytes)
                </span>
              </dd>
            </div>
            <div>
              <dt>Model / Tracker</dt>
              <dd>YOLOX-Nano · SORT (max_age 15, min_hits 3)</dd>
            </div>
          </dl>

          {isProcessing && (
            <div className="processing-banner" role="status" aria-live="polite">
              <div className="processing-banner__top">
                <span className="processing-banner__label">
                  Running frame-by-frame detection &amp; tracking…
                </span>
                <span className="mono-value">{formatElapsed(elapsed)}</span>
              </div>
              <div className="indeterminate-track" aria-hidden="true">
                <div className="indeterminate-track__runner" />
              </div>
              <p className="processing-banner__note">
                CPU inference time scales with frame count and resolution. The backend does not report intermediate percentages, so elapsed time is shown honestly.
              </p>
            </div>
          )}

          {isDone && (
            <div className="inline-notice inline-notice--success" role="status">
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>
                Processed output saved as <code>{result.output_filename}</code>.
              </span>
            </div>
          )}

          {processError && (
            <div className="inline-notice inline-notice--error" role="alert">
              <AlertCircle size={16} aria-hidden="true" />
              <span>{processError}</span>
            </div>
          )}

          <div className="control-plate__actions">
            <button
              type="button"
              className="btn btn--accent btn--full"
              onClick={onProcess}
              disabled={isProcessing || !isReady}
            >
              <Play size={15} fill="currentColor" aria-hidden="true" />
              <span>
                {isProcessing
                  ? 'Processing video…'
                  : isDone
                  ? 'Re-run detection'
                  : 'Start detection'}
              </span>
            </button>

            {!isProcessing && (
              <button
                type="button"
                className="btn btn--ghost btn--full"
                onClick={onReset}
              >
                <RotateCcw size={14} aria-hidden="true" />
                <span>Start new session</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

