/* Centralized VisionTrack AI backend API client.
 * Uses Vite dev proxy (/api -> http://127.0.0.1:8000) by default.
 * Override with VITE_API_BASE_URL for production deployments.
 */

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')

function extractErrorDetail(payload, fallback) {
  if (!payload) return fallback
  if (typeof payload === 'string') return payload
  if (typeof payload.detail === 'string') return payload.detail
  if (Array.isArray(payload.detail) && payload.detail.length > 0) {
    return payload.detail.map((item) => item.msg || String(item)).join('; ')
  }
  if (typeof payload.message === 'string') return payload.message
  return fallback
}

async function parseJsonSafe(response) {
  const text = await response.text()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return { detail: text }
  }
}

/**
 * GET /health — verify FastAPI service availability.
 */
export async function checkBackendHealth(signal) {
  const response = await fetch(`${API_BASE_URL}/health`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  })

  if (!response.ok) {
    const payload = await parseJsonSafe(response)
    throw new Error(extractErrorDetail(payload, `Backend returned HTTP ${response.status}`))
  }

  return response.json()
}

/**
 * POST /upload — upload a video file via multipart/form-data.
 * Uses XMLHttpRequest so the UI can display genuine upload byte progress.
 */
export function uploadVideo(file, { onProgress } = {}) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${API_BASE_URL}/upload`)
    xhr.setRequestHeader('Accept', 'application/json')

    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable && typeof onProgress === 'function') {
        const percent = Math.round((event.loaded / event.total) * 100)
        onProgress({
          loaded: event.loaded,
          total: event.total,
          percent,
        })
      }
    })

    xhr.addEventListener('load', () => {
      let payload = null
      try {
        payload = xhr.responseText ? JSON.parse(xhr.responseText) : null
      } catch {
        payload = null
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(payload)
      } else {
        reject(
          new Error(
            extractErrorDetail(
              payload,
              `Upload failed with status ${xhr.status}.`
            )
          )
        )
      }
    })

    xhr.addEventListener('error', () => {
      reject(
        new Error(
          'Unable to reach the VisionTrack AI backend. Confirm FastAPI is running on http://127.0.0.1:8000.'
        )
      )
    })

    xhr.addEventListener('abort', () => {
      reject(new Error('Upload was cancelled.'))
    })

    const formData = new FormData()
    formData.append('file', file)
    xhr.send(formData)
  })
}

/**
 * POST /process/{filename} — run YOLOX-Nano detection and SORT tracking.
 */
export async function processUploadedVideo(filename, signal) {
  const response = await fetch(
    `${API_BASE_URL}/process/${encodeURIComponent(filename)}`,
    {
      method: 'POST',
      headers: { Accept: 'application/json' },
      signal,
    }
  )

  const payload = await parseJsonSafe(response)

  if (!response.ok) {
    throw new Error(
      extractErrorDetail(
        payload,
        `Processing failed with status ${response.status}.`
      )
    )
  }

  return payload
}

/**
 * GET /results/{filename} — fetch processed MP4 as a Blob (fallback when
 * direct streaming fails in the browser).
 */
export async function fetchProcessedVideoBlob(filename, signal) {
  const response = await fetch(
    getResultStreamUrl(filename),
    {
      method: 'GET',
      headers: { Accept: 'video/mp4,*/*' },
      signal,
    }
  )

  if (!response.ok) {
    const payload = await parseJsonSafe(response)
    throw new Error(
      extractErrorDetail(
        payload,
        `Could not retrieve processed video (HTTP ${response.status}).`
      )
    )
  }

  const blob = await response.blob()
  if (!blob || blob.size === 0) {
    throw new Error('The backend returned an empty video file.')
  }

  return blob.type ? blob : new Blob([blob], { type: 'video/mp4' })
}

/**
 * Returns the proxied streaming URL for inline <video> playback via HTTP 206 Range requests.
 */
export function getResultStreamUrl(filename) {
  return `${API_BASE_URL}/results/${encodeURIComponent(filename)}`
}

/**
 * Returns the direct backend URL for downloads.
 */
export function getResultDownloadUrl(filename) {
  return getResultStreamUrl(filename)
}

