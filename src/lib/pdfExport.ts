import type { PageSize } from '@/types/resume'

/**
 * Rasterise the off-screen resume page and save it as a real PDF file — no print
 * dialog. The source element should be a visible (off-screen, not `display:none`)
 * `.page-sheet` containing the document.
 */
export async function downloadResumePdf(
  element: HTMLElement,
  pageSize: PageSize,
  filename: string,
) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import('html2canvas-pro'),
    import('jspdf'),
  ])

  if (document.fonts?.ready) {
    await document.fonts.ready.catch(() => undefined)
  }
  await new Promise((resolve) => window.setTimeout(resolve, 90))

  const scale = Math.min(3, Math.max(2, window.devicePixelRatio || 2))
  const canvas = await html2canvas(element, {
    backgroundColor: '#ffffff',
    scale,
    useCORS: true,
    logging: false,
  })

  const pageWidthMm = pageSize === 'A4' ? 210 : 215.9
  const pageHeightMm = pageSize === 'A4' ? 297 : 279.4
  const pageHeight = Math.max(1, Math.round((canvas.width / pageWidthMm) * pageHeightMm))
  const totalPages = Math.max(1, Math.ceil((canvas.height - 2) / pageHeight))

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: pageSize === 'A4' ? 'a4' : 'letter',
    compress: true,
  })

  for (let page = 0; page < totalPages; page += 1) {
    const sourceY = page * pageHeight
    const sliceHeight = Math.min(pageHeight, canvas.height - sourceY)
    if (sliceHeight <= 0) break

    const slice = document.createElement('canvas')
    slice.width = canvas.width
    slice.height = sliceHeight
    const context = slice.getContext('2d')
    if (!context) throw new Error('Canvas is unavailable in this browser.')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, slice.width, slice.height)
    context.drawImage(
      canvas,
      0,
      sourceY,
      canvas.width,
      sliceHeight,
      0,
      0,
      canvas.width,
      sliceHeight,
    )

    if (page > 0) pdf.addPage()
    const image = slice.toDataURL('image/jpeg', 0.95)
    const sliceHeightMm = (sliceHeight / canvas.width) * pageWidthMm
    pdf.addImage(image, 'JPEG', 0, 0, pageWidthMm, sliceHeightMm, undefined, 'FAST')
  }

  pdf.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`)
}
