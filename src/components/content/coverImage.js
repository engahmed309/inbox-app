// تجهيز صورة الغلاف في المتصفح: JPEG، أقصاها ٢ ميجا (حد يوتيوب)، ومن غير تكبير
const MAX_BYTES = 2 * 1024 * 1024
const QUALITIES = [0.92, 0.85, 0.75, 0.65, 0.5]

// bounds = [أقصى عرض، أقصى طول]. من غيرها: ١٠٨٠×١٩٢٠ للطولي و١٩٢٠×١٠٨٠ للأفقي
export async function prepareCover(file, bounds) {
  if (!String(file.type).startsWith('image/')) throw new Error('type')
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error('read') })
  const [maxWidth, maxHeight] = bounds || (bitmap.height >= bitmap.width ? [1080, 1920] : [1920, 1080])
  const scale = Math.min(1, maxWidth / bitmap.width, maxHeight / bitmap.height)
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext('2d')
  context.fillStyle = '#000'                    // الشفاف في PNG بيبقى أسود مش عشوائي
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close?.()
  for (const quality of QUALITIES) {
    const blob = await new Promise(done => canvas.toBlob(done, 'image/jpeg', quality))
    if (blob && blob.size <= MAX_BYTES) return { file, blob, width: canvas.width, height: canvas.height, url: URL.createObjectURL(blob) }
  }
  throw new Error('big')
}

// تيك توك أقصى غلاف عنده ١٠٨٠×١٩٢٠، فالصورة الأعرض بنعمل له منها نسخة أصغر
export const coverForPlatform = async (cover, platform) => (platform === 'tiktok' && cover.width > 1080 ? prepareCover(cover.file, [1080, 1920]) : cover)
