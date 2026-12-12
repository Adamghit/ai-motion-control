import { GoogleGenAI, createPartFromUri, createUserContent } from '@google/genai'

const MODELS = [
  process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  process.env.GEMINI_MODEL_FALLBACK || 'gemini-3.5-flash',
]
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

function client() {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) throw new Error('GEMINI_API_KEY belum diisi di server.')
  return new GoogleGenAI({ apiKey })
}

// Mengirim satu video ke Gemini. Mencoba model utama dulu, lalu cadangan.
// Mengembalikan { text, model }.
export async function analyzeVideo({ path, mimeType, systemInstruction, prompt }) {
  const ai = client()
  const uploaded = await ai.files.upload({ file: path, config: { mimeType } })

  try {
    let f = uploaded
    const deadline = Date.now() + 90000
    while (f.state === 'PROCESSING') {
      if (Date.now() > deadline) throw new Error('Gemini terlalu lama memproses video.')
      await wait(2000)
      f = await ai.files.get({ name: uploaded.name })
    }
    if (f.state === 'FAILED') throw new Error('Gemini gagal memproses video ini.')

    const contents = createUserContent([createPartFromUri(f.uri, f.mimeType || mimeType), prompt])
    const errors = []
    for (const model of MODELS) {
      try {
        const res = await ai.models.generateContent({
          model,
          contents,
          config: { systemInstruction, responseMimeType: 'application/json', temperature: 0.2 },
        })
        if (res.text) return { text: res.text, model }
        errors.push(`${model}: jawaban kosong`)
      } catch (e) {
        errors.push(`${model}: ${e.message}`)
      }
    }
    throw new Error('Semua model gagal. ' + errors.join(' | '))
  } finally {
    ai.files.delete({ name: uploaded.name }).catch(() => {})
  }
}
