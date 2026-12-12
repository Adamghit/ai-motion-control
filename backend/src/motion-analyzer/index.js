import { analyzeVideo } from '../ai-provider/gemini.js'

const FIELDS = ['pose_start', 'main_motion', 'pose_end', 'expression', 'direction', 'speed', 'camera', 'transition']
const STATUS = ['ok', 'uncertain', 'unavailable']
const r2 = (x) => Math.round(x * 100) / 100
const str = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null)
const num = (v) => (v !== null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null)

const SYSTEM = `You are a motion analyst. You watch a reference video and describe ONLY what is visibly happening, in time order.
Rules:
- Never invent details. If something is not visible or you are not sure, set the field to null and set status to "uncertain" or "unavailable".
- Ignore audio completely. Describe visual motion only.
- Split the video at natural motion transitions, not at equal time slices. Do not cut in the middle of an action.
- Timestamps are seconds from the start of the video (decimals allowed). Segments must follow video order without overlapping.
- Write descriptions in short, concrete English (they will be reused in video generator prompts).
- Return JSON only, no markdown.`

function buildPrompt(meta) {
  return `Analyze this video. Duration: ${meta.duration.toFixed(1)} seconds. Aspect ratio: ${meta.ratio}.
Return JSON in exactly this shape:
{
  "summary": "one sentence about what happens",
  "camera_overall": "overall camera behavior or null",
  "segments": [
    {
      "start": 0.0,
      "end": 3.5,
      "pose_start": "body pose at start",
      "main_motion": "main movement in this segment",
      "pose_end": "body pose at end",
      "expression": "facial expression and eye direction",
      "direction": "movement direction relative to camera",
      "speed": "slow | medium | fast, with a short note",
      "camera": "camera angle, distance, and any pan/tilt/zoom/tracking",
      "transition": "how this segment connects to the next",
      "status": "ok | uncertain | unavailable",
      "note": "short reason if uncertain, else null"
    }
  ]
}
Cover the whole video from 0 to ${meta.duration.toFixed(1)} seconds.`
}

function parseJson(text) {
  const clean = String(text).trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '')
  try {
    return JSON.parse(clean)
  } catch {
    throw new Error('Jawaban AI bukan JSON yang valid. Coba analisis ulang.')
  }
}

// Merapikan dan memvalidasi hasil AI. Data yang hilang tidak diisi tebakan.
export function normalize(raw, meta) {
  const dur = meta.duration
  const list = Array.isArray(raw?.segments) ? raw.segments : []
  const segments = list
    .map((s) => {
      let start = num(s.start)
      let end = num(s.end)
      if (start === null || end === null) return null
      start = Math.min(Math.max(start, 0), dur)
      end = Math.min(Math.max(end, 0), dur)
      if (end <= start) return null
      const item = { start: r2(start), end: r2(end) }
      let missing = 0
      for (const f of FIELDS) {
        item[f] = str(s[f])
        if (item[f] === null) missing++
      }
      let status = STATUS.includes(s.status) ? s.status : 'uncertain'
      if (missing > 0 && status === 'ok') status = 'uncertain'
      item.status = status
      item.note = str(s.note)
      return item
    })
    .filter(Boolean)
    .sort((a, b) => a.start - b.start)
    .map((s, i) => ({ id: i + 1, ...s }))

  if (!segments.length) throw new Error('AI tidak mengembalikan gerakan yang valid. Coba analisis ulang.')

  // Cari bagian video yang tidak tercakup, supaya tidak disembunyikan.
  const gaps = []
  let cursor = 0
  for (const s of segments) {
    if (s.start - cursor > 1) gaps.push({ start: r2(cursor), end: s.start })
    cursor = Math.max(cursor, s.end)
  }
  if (dur - cursor > 1) gaps.push({ start: r2(cursor), end: r2(dur) })

  return {
    summary: str(raw?.summary),
    camera_overall: str(raw?.camera_overall),
    segments,
    gaps,
  }
}

export async function analyzeMotion({ path, mimeType, meta }) {
  const { text, model } = await analyzeVideo({
    path,
    mimeType,
    systemInstruction: SYSTEM,
    prompt: buildPrompt(meta),
  })
  const dna = normalize(parseJson(text), meta)
  return {
    version: 1,
    model,
    generatedAt: new Date().toISOString(),
    video: meta,
    ...dna,
  }
}
