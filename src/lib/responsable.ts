import { WHATSAPP_NUMBER } from './env'

/**
 * Datos del responsable del tratamiento de datos personales (LFPDPPP).
 * Es el ÚNICO lugar donde se capturan (confirmados por José el 14 de diciembre de 2026).
 * Lo que valga `null` se omite en el aviso en lugar de mostrar un hueco.
 */
export interface Responsable {
  /** Nombre comercial de la tienda. */
  nombreComercial: string
  /** Nombre completo (persona física) o razón social (persona moral) del responsable. */
  nombre: string | null
  /** Domicilio completo del responsable (calle, número, colonia, C.P., alcaldía, ciudad). */
  domicilio: string | null
  /** Correo para solicitudes ARCO, revocación del consentimiento y dudas de privacidad. */
  correoArco: string | null
  /** Número de WhatsApp del negocio (el mismo que usa la tienda), solo dígitos con lada de país. */
  whatsapp: string | null
}

export const RESPONSABLE: Responsable = {
  nombreComercial: 'Dulce Eternidad',
  nombre: 'Dulce Eternidad',
  domicilio: 'Av. Té 950, Col. Granjas México, Alcaldía Iztacalco, C.P. 08400, Ciudad de México',
  correoArco: 'mmartinezg2207@alumno.ipn.mx',
  whatsapp: WHATSAPP_NUMBER || null,
}

/** Medio para ejercer derechos ARCO: el correo, o el WhatsApp del negocio si no hay correo. */
export const hayMedioArco = Boolean(RESPONSABLE.correoArco || RESPONSABLE.whatsapp)

/**
 * `true` cuando ya están los datos que exige el art. 15 de la LFPDPPP (identidad, domicilio y un
 * medio para ejercer derechos). Mientras sea `false`, la página y el aviso simplificado omiten lo que falta.
 */
export const RESPONSABLE_COMPLETO = Boolean(RESPONSABLE.nombre && RESPONSABLE.domicilio && hayMedioArco)

/** "522218634670" -> "+52 221 863 4670" (si no tiene el formato esperado, se deja con "+"). */
export function telefonoLegible(digitos: string): string {
  const m = /^52(\d{3})(\d{3})(\d{4})$/.exec(digitos)
  return m ? `+52 ${m[1]} ${m[2]} ${m[3]}` : `+${digitos}`
}
