export const ALLOWED_EXTENSIONS = ['.mp4', '.avi', '.mov', '.mkv']
export const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024
export const MAX_FILE_SIZE_MB = 50

/**
 * Print-inspired mineral pigment palette for object class swatches.
 */
const CLASS_SWATCHES = [
  { color: '#1f6b4e', label: 'Pine' },
  { color: '#2554a3', label: 'Cobalt' },
  { color: '#d9381e', label: 'Vermilion' },
  { color: '#a86b14', label: 'Ochre' },
  { color: '#6b3f6e', label: 'Plum' },
  { color: '#1c6e75', label: 'Teal' },
  { color: '#8f4024', label: 'Sienna' },
  { color: '#455163', label: 'Slate' },
]

export function getClassColor(className, fallbackIndex = 0) {
  if (!className) return CLASS_SWATCHES[fallbackIndex % CLASS_SWATCHES.length].color
  let hash = 0
  for (let i = 0; i < className.length; i += 1) {
    hash = (hash * 31 + className.charCodeAt(i)) >>> 0
  }
  return CLASS_SWATCHES[(hash + fallbackIndex) % CLASS_SWATCHES.length].color
}

export function getFileExtension(filename = '') {
  const dot = filename.lastIndexOf('.')
  if (dot === -1) return ''
  return filename.slice(dot).toLowerCase()
}

export function validateVideoFile(file) {
  if (!file) {
    return 'Please select a video file.'
  }

  const ext = getFileExtension(file.name)
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    return `Unsupported format "${ext || 'unknown'}". Allowed extensions: MP4, AVI, MOV, MKV.`
  }

  if (file.size === 0) {
    return 'The selected file is empty.'
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return `File is ${formatBytes(file.size)}, which exceeds the ${MAX_FILE_SIZE_MB} MB upload limit.`
  }

  return null
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '—'
  if (bytes === 0) return '0 B'
  const mb = bytes / (1024 * 1024)
  if (mb >= 1) return `${mb.toFixed(2)} MB`
  const kb = bytes / 1024
  return `${kb.toFixed(1)} KB`
}

export function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00'
  const total = Math.floor(seconds)
  const mins = Math.floor(total / 60)
  const secs = total % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export function formatPreciseDuration(frames, fps) {
  if (!Number.isFinite(frames) || !Number.isFinite(fps) || fps <= 0) return null
  return frames / fps
}

export function formatElapsed(seconds) {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  if (mins > 0) return `${mins}m ${String(secs).padStart(2, '0')}s`
  return `${secs}s`
}

export function titleCase(str = '') {
  return str
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

