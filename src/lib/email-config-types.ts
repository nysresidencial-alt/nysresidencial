export interface ManagementCompanyInfo {
  id: string
  name: string
  rut: string | null
  logoUrl: string | null
  email: string | null
  phone: string | null
  address: string | null
  isDefault: boolean
  contractsCount?: number
}

export const FALLBACK_MANAGEMENT_COMPANY: ManagementCompanyInfo = {
  id: 'default-fallback',
  name: 'NyS Negocios y Soluciones Inmobiliarias',
  rut: null,
  logoUrl: null,
  email: 'administracion@sunrisechile.cl',
  phone: '+56 9 9885 9496',
  address: '1 Sur Nº885, Talca',
  isDefault: true,
}

export interface EmailConfigData {
  isTestMode: boolean
  testEmail: string
  // Plantilla Vouchers / Recibos
  subject: string
  companyHeader: string
  companySubtitle: string
  introMessage: string
  footerNote: string
  companyFooter: string
  // Plantilla Reajustes
  reajusteSubject: string
  reajusteSubtitle: string
  reajusteIntro: string
  reajusteProportionalIntro: string
  reajusteFooterNote: string
}

export const DEFAULT_EMAIL_CONFIG: EmailConfigData = {
  isTestMode: true,
  testEmail: 'administracion@sunrisechile.cl',
  subject: 'Comprobante de Pago Arriendo Nº {RECIBO} - {EDIFICIO} {UNIDAD} ({MES} {ANO})',
  companyHeader: 'NyS Negocios y Soluciones Inmobiliarias',
  companySubtitle: 'Comprobante Oficial de Pago de Arriendo',
  introMessage:
    'Estimado(a) {ARRENDATARIO},\n\nConfirmamos la recepción de tu pago correspondiente al periodo de {MES} {ANO}. A continuación detallamos los datos de la operación:',
  footerNote:
    'Se adjunta a este correo el Recibo Oficial de Arriendo timbrado con PAGADO en formato PDF (1 plana).',
  companyFooter:
    'NyS Negocios y Soluciones Inmobiliarias / Administración Sunrise\n1 Sur Nº885, Talca | administracion@sunrisechile.cl',
  reajusteSubject: 'Notificación de Reajuste de Arriendo ({PERIODO}) - {EDIFICIO} {UNIDAD}',
  reajusteSubtitle: 'Notificación de Reajuste de Arriendo',
  reajusteIntro:
    'Estimado(a) {ARRENDATARIO},\n\nDe acuerdo con las condiciones vigentes de su contrato de arriendo, corresponde aplicar el reajuste semestral del {TASA} para el período {PERIODO}.',
  reajusteProportionalIntro:
    'Estimado(a) {ARRENDATARIO},\n\nDe acuerdo con las condiciones vigentes y considerando {MESES} meses transcurridos desde el inicio del contrato, se aplicó un reajuste proporcional del {TASA} (sobre la tasa semestral base del {TASA_BASE}) para el período {PERIODO}.',
  reajusteFooterNote:
    'Ante cualquier consulta respecto a este reajuste, puede comunicarse directamente con nuestra administración a través de los canales de contacto indicados al pie.',
}
