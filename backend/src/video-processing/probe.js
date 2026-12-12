import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const run = promisify(execFile)

const COMMON = [['9:16', 9 / 16], ['16:9', 16 / 9], ['1:1', 1], ['4:5', 4 / 5], ['3:4', 3 / 4], ['4:3', 4 / 3]]
const gcd = (a, b) => (b ? gcd(b, a % b) : a)

function ratioLabel(w, h) {
  const hit = COMMON.find(([, v]) => Math.abs(v - w / h) < 0.02)
  if (hit) return hit[0]
  const g = gcd(w, h)
  return `${w / g}:${h / g}`
}

function parseFps(s) {
  const [a, b] = String(s || '0/1').split('/').map(Number)
  return b ? a / b : 0
}

// Membaca metadata pasti dengan ffprobe (bagian dari FFmpeg).
export async function probeVideo(path) {
  const { stdout } = await run(
    'ffprobe',
    ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', path],
    { timeout: 20000, maxBuffer: 5 * 1024 * 1024 },
  )
  const info = JSON.parse(stdout)
  const v = info.streams?.find((s) => s.codec_type === 'video')
  if (!v) throw new Error('File tidak berisi video.')

  let w = v.width
  let h = v.height
  // Video dari HP sering punya rotasi di metadata. Kalau 90 derajat, tukar lebar dan tinggi.
  const rot = Math.abs(Number(v.tags?.rotate ?? v.side_data_list?.find((d) => d.rotation !== undefined)?.rotation ?? 0)) % 180
  if (rot === 90) [w, h] = [h, w]

  const fps = parseFps(v.avg_frame_rate) || parseFps(v.r_frame_rate)
  return {
    duration: Number(info.format?.duration ?? v.duration ?? 0),
    width: w,
    height: h,
    ratio: ratioLabel(w, h),
    fps: fps ? Math.round(fps * 100) / 100 : null,
    codec: v.codec_name,
    hasAudio: info.streams.some((s) => s.codec_type === 'audio'),
  }
}
