import { useEffect, useRef, useState } from 'react'
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize2,
  Download,
  AlertTriangle,
  Film,
  Loader2,
} from 'lucide-react'
import { formatDuration } from '../utils/format.js'

const PLAYBACK_RATES = [0.5, 1, 1.5, 2]

export default function DetectionViewer({
  result,
  videoUrl,
  videoSourceMode,
  videoAttempt,
  videoLoading,
  videoError,
  onDownload,
  onRetryVideo,
  onFallbackToBlob,
}) {
  const videoRef = useRef(null)
  const frameRef = useRef(null)

  const [isPlaying, setIsPlaying] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [playbackRate, setPlaybackRate] = useState(1)
  const [metadataReady, setMetadataReady] = useState(false)
  const [decodeError, setDecodeError] = useState(null)

  useEffect(() => {
    setIsPlaying(false)
    setCurrentTime(0)
    setDuration(0)
    setPlaybackRate(1)
    setMetadataReady(false)
    setDecodeError(null)
  }, [videoUrl, videoAttempt])

  const stats = result?.statistics

  const togglePlay = async () => {
    const video = videoRef.current
    if (!video || decodeError) return
    if (video.paused || video.ended) {
      try {
        await video.play()
      } catch {
        // Ignore browser autoplay rejection
      }
    } else {
      video.pause()
    }
  }

  const toggleMute = () => {
    const video = videoRef.current
    if (!video) return
    video.muted = !video.muted
    setIsMuted(video.muted)
  }

  const handleSeek = (event) => {
    const video = videoRef.current
    if (!video || !Number.isFinite(duration) || duration <= 0) return
    const nextTime = Number(event.target.value)
    video.currentTime = nextTime
    setCurrentTime(nextTime)
  }

  const handleRateChange = (rate) => {
    const video = videoRef.current
    setPlaybackRate(rate)
    if (video) video.playbackRate = rate
  }

  const handleFullscreen = () => {
    const target = frameRef.current
    if (!target) return
    if (document.fullscreenElement) {
      document.exitFullscreen?.()
    } else {
      target.requestFullscreen?.()
    }
  }

  const handleVideoError = () => {
    const video = videoRef.current
    const code = video?.error?.code

    // If direct HTTP Range streaming hits a network or source error,
    // automatically retry once by fetching the MP4 as a Blob URL.
    if (
      videoSourceMode === 'stream' &&
      (code === 2 || code === 4) &&
      typeof onFallbackToBlob === 'function'
    ) {
      onFallbackToBlob()
      return
    }

    if (code === 3 || code === 4) {
      setDecodeError(
        'This browser could not decode the processed MP4 video stream. Download the annotated file to view it in VLC, QuickTime, or Windows Media Player.'
      )
    } else {
      setDecodeError(
        'The processed video could not be played inline. You can retry loading or download the file directly.'
      )
    }
  }

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0

  return (
    <section id="screening" className="section section--screening">
      <div className="container">
        <header className="section-head">
          <div className="section-head__meta">
            <span className="section-num">02</span>
            <span className="section-kicker">DETECTION WORKSPACE · SCREENING ROOM</span>
          </div>
          <div className="section-head__row">
            <h2 className="section-title">Annotated sequence preview</h2>
            {result && (
              <button
                type="button"
                className="btn btn--outline"
                onClick={onDownload}
                disabled={!videoUrl && !result?.output_filename}
              >
                <Download size={15} aria-hidden="true" />
                <span>Download MP4</span>
              </button>
            )}
          </div>
        </header>

        <div className="viewer-shell" ref={frameRef}>
          <span className="tick tick--tl" aria-hidden="true" />
          <span className="tick tick--tr" aria-hidden="true" />
          <span className="tick tick--bl" aria-hidden="true" />
          <span className="tick tick--br" aria-hidden="true" />

          <div className="viewer-topbar">
            <div className="viewer-topbar__left">
              <span className={`viewer-tally ${isPlaying ? 'is-live' : ''}`} aria-hidden="true" />
              <span className="mono-label">
                {result ? result.output_filename : 'NO OUTPUT LOADED'}
              </span>
            </div>
            <div className="viewer-topbar__right">
              {stats?.resolution && <span className="mono-label">{stats.resolution}</span>}
              {stats?.video_fps && <span className="mono-label">{stats.video_fps} FPS</span>}
              {stats?.processed_frames != null && (
                <span className="mono-label">{stats.processed_frames} FR</span>
              )}
            </div>
          </div>

          <div className="viewer-stage">
            {!result && !videoLoading && (
              <div className="viewer-empty">
                <Film size={28} strokeWidth={1.35} aria-hidden="true" />
                <h3>Awaiting processed sequence</h3>
                <p>
                  Upload a video and run detection in Stage 01. The real annotated MP4
                  served by <code>GET /results/&#123;filename&#125;</code> will stream directly into this player.
                </p>
              </div>
            )}

            {videoLoading && (
              <div className="viewer-empty" role="status" aria-live="polite">
                <Loader2 size={26} className="spin" aria-hidden="true" />
                <h3>Retrieving processed video…</h3>
                <p>Direct stream failed; falling back to Blob download from the backend.</p>
              </div>
            )}

            {videoError && !videoLoading && (
              <div className="viewer-empty viewer-empty--error" role="alert">
                <AlertTriangle size={26} strokeWidth={1.6} aria-hidden="true" />
                <h3>Could not load preview</h3>
                <p>{videoError}</p>
                <div className="viewer-empty__actions">
                  <button type="button" className="btn btn--outline" onClick={onRetryVideo}>
                    Retry preview
                  </button>
                  <button type="button" className="btn btn--primary" onClick={onDownload}>
                    <Download size={15} aria-hidden="true" />
                    <span>Download directly</span>
                  </button>
                </div>
              </div>
            )}

            {videoUrl && !videoLoading && !videoError && (
              <>
                <video
                  key={`${videoUrl}-${videoAttempt}`}
                  ref={videoRef}
                  src={videoUrl}
                  className={`viewer-video ${decodeError ? 'is-hidden' : ''}`}
                  playsInline
                  preload="metadata"
                  onClick={togglePlay}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onEnded={() => setIsPlaying(false)}
                  onLoadedMetadata={(e) => {
                    setDuration(e.currentTarget.duration || 0)
                    e.currentTarget.playbackRate = playbackRate
                    setMetadataReady(true)
                  }}
                  onCanPlay={() => setMetadataReady(true)}
                  onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime || 0)}
                  onError={handleVideoError}
                />

                {!metadataReady && !decodeError && (
                  <div className="viewer-loading-badge" role="status" aria-live="polite">
                    <Loader2 size={14} className="spin" aria-hidden="true" />
                    <span>Loading video metadata…</span>
                  </div>
                )}

                {decodeError && (
                  <div className="viewer-empty viewer-empty--error" role="alert">
                    <AlertTriangle size={26} strokeWidth={1.6} aria-hidden="true" />
                    <h3>Inline codec playback unsupported</h3>
                    <p>{decodeError}</p>
                    <div className="viewer-empty__actions">
                      <button type="button" className="btn btn--outline" onClick={onRetryVideo}>
                        Retry preview
                      </button>
                      <button type="button" className="btn btn--primary" onClick={onDownload}>
                        <Download size={15} aria-hidden="true" />
                        <span>Download processed MP4</span>
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {videoUrl && !videoLoading && !videoError && !decodeError && (
            <div className="viewer-controls" aria-label="Video playback controls">
              <button
                type="button"
                className="ctrl-btn"
                onClick={togglePlay}
                aria-label={isPlaying ? 'Pause video' : 'Play video'}
              >
                {isPlaying ? <Pause size={16} /> : <Play size={16} />}
              </button>

              <span className="timecode" aria-live="off">
                {formatDuration(currentTime)} <span className="timecode__sep">/</span>{' '}
                {formatDuration(duration)}
              </span>

              <div className="scrubber">
                <div className="scrubber__fill" style={{ width: `${progressPct}%` }} />
                <input
                  type="range"
                  min={0}
                  max={duration > 0 ? duration : 0}
                  step={0.05}
                  value={currentTime}
                  onChange={handleSeek}
                  aria-label="Seek video timeline"
                />
              </div>

              <div className="rate-group" role="group" aria-label="Playback speed">
                {PLAYBACK_RATES.map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    className={`rate-btn ${playbackRate === rate ? 'is-active' : ''}`}
                    onClick={() => handleRateChange(rate)}
                  >
                    {rate}×
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="ctrl-btn"
                onClick={toggleMute}
                aria-label={isMuted ? 'Unmute video' : 'Mute video'}
              >
                {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
              </button>

              <button
                type="button"
                className="ctrl-btn"
                onClick={handleFullscreen}
                aria-label="Toggle fullscreen"
              >
                <Maximize2 size={15} />
              </button>
            </div>
          )}
        </div>

        <p className="viewer-caption">
          Bounding boxes, class labels, confidence scores, and SORT track IDs shown in the video are rendered directly by the Python backend using YOLOX-Nano and OpenCV — no overlays are simulated in the browser.
        </p>
      </div>
    </section>
  )
}

