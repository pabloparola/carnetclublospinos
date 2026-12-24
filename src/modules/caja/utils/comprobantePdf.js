import { jsPDF } from 'jspdf'
import QRCode from 'qrcode'
import { formatARS, getMetodoPagoLabel } from './cuotasCalculator'
import { buildVerificacionUrl } from './comprobanteUtils'

async function loadImageAsDataUrl(src) {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return null
  try {
    const res = await fetch(src)
    if (!res.ok) return null
    const blob = await res.blob()
    return await new Promise((resolve) => {
      const reader = new FileReader()
      reader.onloadend = () => resolve(reader.result || null)
      reader.onerror = () => resolve(null)
      reader.readAsDataURL(blob)
    })
  } catch {
    return null
  }
}

/**
 * Genera el PDF del comprobante de pago con escudo, detalle y QR único de verificación.
 */
export async function generateComprobantePdfDoc(comprobante, { origin = null } = {}) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  })

  const verifyUrl = buildVerificacionUrl(comprobante.codigo, origin)
  const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
    width: 240,
    margin: 1,
    errorCorrectionLevel: 'M'
  })

  // Encabezado verde institucional
  doc.setFillColor(20, 83, 45)
  doc.rect(0, 0, 210, 38, 'F')

  const logoDataUrl = await loadImageAsDataUrl('/images/logo-los-pinos.png')
  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, 'PNG', 14, 6, 24, 26)
    } catch {
      // Continuar sin logo si el formato falla
    }
  }

  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  doc.text('CLUB LOS PINOS', 44, 17)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text('Tesorería • Comprobante Oficial de Pago de Cuota', 44, 24)
  doc.text('Rugby & Hockey — Gestión Digital', 44, 30)

  // Caja de número de recibo
  doc.setFillColor(240, 253, 244)
  doc.setDrawColor(187, 247, 208)
  doc.roundedRect(140, 8, 56, 22, 3, 3, 'FD')
  doc.setTextColor(20, 83, 45)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.text('COMPROBANTE N°', 168, 15, { align: 'center' })
  doc.setFontSize(13)
  doc.text(String(comprobante.numeroRecibo || 'REC-000000'), 168, 24, { align: 'center' })

  // Banner de estado si estuviera anulado
  let y = 48
  if (comprobante.estado === 'anulado') {
    doc.setFillColor(254, 226, 226)
    doc.setDrawColor(220, 38, 38)
    doc.roundedRect(14, y, 182, 16, 2, 2, 'FD')
    doc.setTextColor(153, 27, 27)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.text('COMPROBANTE ANULADO — SIN VALIDEZ', 105, y + 7, { align: 'center' })
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.text(
      `Anulado el ${comprobante.anuladoFecha || '—'} por ${comprobante.anuladoPorNombre || '—'} (${comprobante.anuladoMotivo || ''})`,
      105,
      y + 13,
      { align: 'center' }
    )
    y += 22
  }

  // Datos del socio y del pago
  doc.setTextColor(15, 23, 42)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text('Datos del Socio y Pago Imputado', 14, y)
  y += 4

  doc.setDrawColor(226, 232, 240)
  doc.setFillColor(248, 250, 252)
  doc.roundedRect(14, y, 182, 74, 3, 3, 'FD')

  const rows = [
    ['Socio', comprobante.socioNombre || '—'],
    ['N° de Socio / DNI', `N° ${comprobante.socioCodigo || '—'}  •  DNI ${comprobante.socioDni || '—'}`],
    ['Período abonado', comprobante.periodo || '—'],
    ['Concepto / Tarifa', comprobante.tarifaNombre || comprobante.tarifaCodigo || '—'],
    ['Fecha de pago', comprobante.fechaPago || '—'],
    ['Método de pago', getMetodoPagoLabel(comprobante.metodoPago)],
    ['Cobrado por', comprobante.cajeroNombre || comprobante.cajeroUid || 'Tesorería']
  ]

  let rowY = y + 9
  for (const [label, value] of rows) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9.5)
    doc.setTextColor(71, 85, 105)
    doc.text(`${label}:`, 20, rowY)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(15, 23, 42)
    doc.text(String(value), 68, rowY)
    rowY += 9.5
  }

  y += 82

  // Caja destacada del importe
  doc.setFillColor(20, 83, 45)
  doc.roundedRect(14, y, 182, 18, 3, 3, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text('IMPORTE TOTAL ABONADO', 20, y + 11.5)
  doc.setFontSize(15)
  doc.text(formatARS(comprobante.montoPagado), 190, y + 12, { align: 'right' })

  y += 28

  // Bloque QR de verificación antifraude
  doc.setFillColor(255, 255, 255)
  doc.setDrawColor(203, 213, 225)
  doc.roundedRect(14, y, 182, 56, 3, 3, 'FD')

  doc.addImage(qrDataUrl, 'PNG', 20, y + 5, 46, 46)

  doc.setTextColor(15, 23, 42)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text('QR de Verificación Antifraude', 74, y + 13)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(71, 85, 105)
  doc.text(
    'Escaneá este código QR desde el verificador oficial de Tesorería',
    74,
    y + 21
  )
  doc.text(
    'para validar autenticidad, importe real y estado vigente del comprobante.',
    74,
    y + 26.5
  )

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9.5)
  doc.setTextColor(20, 83, 45)
  doc.text(`Código único: ${comprobante.codigo || '—'}`, 74, y + 37)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(100, 116, 139)
  doc.text(verifyUrl, 74, y + 44, { maxWidth: 116 })

  // Pie de página
  doc.setFontSize(8)
  doc.setTextColor(148, 163, 184)
  doc.text(
    'Documento emitido electrónicamente por el sistema de gestión de Club Los Pinos. Cualquier alteración invalida este comprobante.',
    105,
    284,
    { align: 'center' }
  )

  return doc
}

export async function downloadComprobantePdf(comprobante, options = {}) {
  const doc = await generateComprobantePdfDoc(comprobante, options)
  const rec = String(comprobante.numeroRecibo || comprobante.codigo || 'comprobante').replace(/[^A-Za-z0-9_-]/g, '')
  const periodo = String(comprobante.periodo || '').replace(/[^0-9-]/g, '')
  const filename = `comprobante-${rec}${periodo ? `-${periodo}` : ''}.pdf`
  doc.save(filename)
  return filename
}
