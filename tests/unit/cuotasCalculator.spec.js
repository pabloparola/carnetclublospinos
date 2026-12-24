import { describe, it, expect } from 'vitest'
import {
  DEFAULT_TARIFAS_2026,
  buildPlanillaImputadaCSV,
  buildResumenPlanillaImputada,
  buildTarifasMap,
  calcularCuotaGrupoFamiliar,
  calcularImporteTarifa,
  calcularMontoCuotaActualizado,
  esIntegranteAsociadoGrupo,
  esProximaCuotaCobrable,
  esTitularGrupoFamiliar,
  evaluarEstadoDeudaSocio,
  getProximaCuotaCobrable,
  isCuotaCancelada,
  normalizePlanPago,
  planIncluyeMes,
  planificarFacturacionMasiva,
  puedeAnularCobro,
  resolverTarifaCodigoSocio,
  validarComposicionGrupoFamiliar
} from '@/modules/caja/utils/cuotasCalculator'

describe('cuotasCalculator (tarifas 2026, descuentos, Colaborador y Regla de Oro)', () => {
  const tarifasMap = buildTarifasMap(DEFAULT_TARIFAS_2026)

  it('calcula precios exactos de Enero 2026 en Efectivo (10 cuotas) y Tarjeta (-10%)', () => {
    expect(calcularImporteTarifa(tarifasMap.ADHERENTE, 'EFECTIVO_TRANSFERENCIA')).toBe(21000)
    expect(calcularImporteTarifa(tarifasMap.RUGBY_INFANTIL, 'EFECTIVO_TRANSFERENCIA')).toBe(15000)
    expect(calcularImporteTarifa(tarifasMap.RUGBY_INFANTIL, 'TARJETA_CREDITO')).toBe(13500)
    expect(calcularImporteTarifa(tarifasMap.HOCKEY_INFANTIL, 'EFECTIVO_TRANSFERENCIA')).toBe(20500)
    expect(calcularImporteTarifa(tarifasMap.HOCKEY_CADETE, 'EFECTIVO_TRANSFERENCIA')).toBe(36000)
    expect(calcularImporteTarifa(tarifasMap.HOCKEY_CADETE, 'TARJETA_CREDITO')).toBe(32400)
    expect(calcularImporteTarifa(tarifasMap.GRUPO_FAMILIAR, 'EFECTIVO_TRANSFERENCIA')).toBe(91000)
  })

  it('resuelve la tarifa correcta según actividad y categoría, y exime a COLABORADOR', () => {
    expect(resolverTarifaCodigoSocio({ actividadId: 'ADHERENTE' })).toBe('ADHERENTE')
    expect(resolverTarifaCodigoSocio({ actividadId: 'RUGBY', nacimiento: '2015-04-01' }, 2026)).toBe('RUGBY_INFANTIL')
    expect(resolverTarifaCodigoSocio({ actividadId: 'HOCKEY', nacimiento: '2015-04-01' }, 2026)).toBe('HOCKEY_INFANTIL')
    expect(resolverTarifaCodigoSocio({ actividadId: 'HOCKEY', nacimiento: '2010-04-01' }, 2026)).toBe('HOCKEY_CADETE')
    expect(resolverTarifaCodigoSocio({ actividadId: 'COLABORADOR' })).toBeNull()
  })

  it('aplica la Regla de Oro actualizando cuotas adeudadas de años anteriores al valor vigente', () => {
    const cuotaViejaImpaga = {
      id: 'soc1_2025-08',
      periodo: '2025-08',
      tarifaCodigo: 'RUGBY_INFANTIL',
      montoOriginal: 9500,
      estado: 'pendiente'
    }
    expect(calcularMontoCuotaActualizado(cuotaViejaImpaga, tarifasMap, 'EFECTIVO_TRANSFERENCIA')).toBe(15000)
    expect(calcularMontoCuotaActualizado(cuotaViejaImpaga, tarifasMap, 'TARJETA_CREDITO')).toBe(13500)

    const cuotaPagada = {
      ...cuotaViejaImpaga,
      estado: 'pagada',
      montoPagado: 9500
    }
    expect(calcularMontoCuotaActualizado(cuotaPagada, tarifasMap, 'EFECTIVO_TRANSFERENCIA')).toBe(9500)
  })

  it('descompone deuda en a vencer, vencida (1-2 meses) y en mora (3+ meses)', () => {
    const today = new Date(2026, 11, 24) // 2026-12-24
    const exento = evaluarEstadoDeudaSocio({ actividadId: 'COLABORADOR', cobraCuota: false }, [], tarifasMap, today)
    expect(exento.estadoCuenta).toBe('exento')
    expect(exento.totalAdeudado).toBe(0)

    const mix = evaluarEstadoDeudaSocio(
      { actividadId: 'RUGBY' },
      [
        { id: 'c0', periodo: '2026-09', tarifaCodigo: 'RUGBY_INFANTIL', montoOriginal: 15000, estado: 'pendiente' }, // 3 meses -> en mora
        { id: 'c1', periodo: '2026-10', tarifaCodigo: 'RUGBY_INFANTIL', montoOriginal: 15000, estado: 'pendiente' }, // 2 meses -> vencida
        { id: 'c2', periodo: '2026-11', tarifaCodigo: 'RUGBY_INFANTIL', montoOriginal: 15000, estado: 'pendiente' }, // 1 mes -> vencida
        { id: 'c3', periodo: '2026-12', tarifaCodigo: 'RUGBY_INFANTIL', montoOriginal: 15000, estado: 'pendiente' }, // mes actual -> a vencer
        { id: 'c4', periodo: '2026-08', tarifaCodigo: 'RUGBY_INFANTIL', montoPagado: 15000, estado: 'pagada' }
      ],
      tarifasMap,
      today
    )
    expect(mix.estadoCuenta).toBe('en_mora')
    expect(mix.deudaEnMora).toBe(15000)
    expect(mix.deudaVencida).toBe(30000)
    expect(mix.deudaAVencer).toBe(15000)
    expect(mix.totalAdeudado).toBe(60000)
    expect(mix.tieneDeudaExigible).toBe(true)

    const soloVencida2Meses = evaluarEstadoDeudaSocio(
      { actividadId: 'RUGBY' },
      [{ id: 'c1', periodo: '2026-10', tarifaCodigo: 'RUGBY_INFANTIL', montoOriginal: 15000, estado: 'pendiente' }],
      tarifasMap,
      today
    )
    expect(soloVencida2Meses.estadoCuenta).toBe('vencida')
    expect(soloVencida2Meses.deudaVencida).toBe(15000)
    expect(soloVencida2Meses.deudaEnMora).toBe(0)

    const soloAVencer = evaluarEstadoDeudaSocio(
      { actividadId: 'RUGBY' },
      [{ id: 'c3', periodo: '2026-12', tarifaCodigo: 'RUGBY_INFANTIL', montoOriginal: 15000, estado: 'pendiente' }],
      tarifasMap,
      today
    )
    expect(soloAVencer.estadoCuenta).toBe('a_vencer')
    expect(soloAVencer.deudaAVencer).toBe(15000)
    expect(soloAVencer.tieneDeudaExigible).toBe(false)

    const alDia = evaluarEstadoDeudaSocio(
      { actividadId: 'RUGBY' },
      [{ id: 'c1', periodo: '2026-02', tarifaCodigo: 'RUGBY_INFANTIL', montoPagado: 15000, estado: 'pagada' }],
      tarifasMap,
      today
    )
    expect(alDia.estadoCuenta).toBe('al_dia')
    expect(alDia.totalAdeudado).toBe(0)
  })

  it('arma la planilla de cuotas imputadas con filtros, totales por método de pago y CSV', () => {
    const cuotas = [
      {
        id: 's1_2026-10',
        periodo: '2026-10',
        socioNombre: 'PEREZ, JUAN',
        socioCodigo: '1001',
        socioDni: '35111222',
        tarifaNombre: 'Infantil (Rugby)',
        montoOriginal: 15000,
        montoPagado: 15000,
        estado: 'pagada',
        metodoPago: 'EFECTIVO',
        fechaPago: '2026-12-20',
        cajeroUid: 'caj-1'
      },
      {
        id: 's2_2026-11',
        periodo: '2026-11',
        socioNombre: 'GOMEZ, ANA',
        socioCodigo: '1002',
        socioDni: '36222333',
        tarifaNombre: 'Cadete (Hockey)',
        montoOriginal: 36000,
        montoPagado: 32400,
        estado: 'pagada',
        metodoPago: 'TARJETA_CREDITO',
        fechaPago: '2026-12-22',
        cajeroUid: 'caj-1'
      },
      {
        id: 's3_2026-12',
        periodo: '2026-12',
        socioNombre: 'LOPEZ, MARIO',
        socioCodigo: '1003',
        socioDni: '37333444',
        tarifaNombre: 'Adherente',
        montoOriginal: 21000,
        montoPagado: 21000,
        estado: 'pagada',
        metodoPago: 'TRANSFERENCIA',
        fechaPago: '2026-12-24',
        cajeroUid: 'caj-2'
      },
      {
        id: 's4_2026-12',
        periodo: '2026-12',
        socioNombre: 'DIAZ, LUIS',
        estado: 'pendiente',
        montoOriginal: 15000
      }
    ]

    const all = buildResumenPlanillaImputada(cuotas)
    expect(all.totalCantidad).toBe(3)
    expect(all.totalCobrado).toBe(68400)
    expect(all.rows[0].fechaPago).toBe('2026-12-24')

    const ef = all.resumenPorMetodo.find((m) => m.id === 'EFECTIVO')
    const tr = all.resumenPorMetodo.find((m) => m.id === 'TRANSFERENCIA')
    const tc = all.resumenPorMetodo.find((m) => m.id === 'TARJETA_CREDITO')
    expect(ef).toMatchObject({ cantidad: 1, total: 15000 })
    expect(tr).toMatchObject({ cantidad: 1, total: 21000 })
    expect(tc).toMatchObject({ cantidad: 1, total: 32400 })

    const soloTarjeta = buildResumenPlanillaImputada(cuotas, {
      fechaDesde: '2026-12-21',
      metodoPago: 'TARJETA_CREDITO'
    })
    expect(soloTarjeta.totalCantidad).toBe(1)
    expect(soloTarjeta.totalCobrado).toBe(32400)

    const csv = buildPlanillaImputadaCSV(all.rows)
    expect(csv).toContain('Tipo;Fecha Movimiento;Fecha Pago Original;Período;N° Socio;DNI;Socio;Tarifa;Método de Pago')
    expect(csv).toContain('LOPEZ, MARIO')
    expect(csv).toContain('Transferencia')
  })

  it('restringe anulación a cobranzas del día para cajero y habilita cualquier fecha para admin', () => {
    const cobroHoy = { id: 'c1', estado: 'pagada', fechaPago: '2026-12-24' }
    const cobroAyer = { id: 'c2', estado: 'pagada', fechaPago: '2026-12-23' }
    const pendiente = { id: 'c3', estado: 'pendiente', fechaPago: '' }

    expect(puedeAnularCobro(cobroHoy, ['cajero'], '2026-12-24')).toBe(true)
    expect(puedeAnularCobro(cobroAyer, ['cajero'], '2026-12-24')).toBe(false)
    expect(puedeAnularCobro(pendiente, ['cajero'], '2026-12-24')).toBe(false)

    expect(puedeAnularCobro(cobroHoy, ['admin'], '2026-12-24')).toBe(true)
    expect(puedeAnularCobro(cobroAyer, ['admin'], '2026-12-24')).toBe(true)
    expect(puedeAnularCobro(cobroHoy, ['socio'], '2026-12-24')).toBe(false)
  })

  it('incluye las anulaciones en la planilla y el CSV con usuario responsable SIN sumar al importe', () => {
    const cobros = [
      {
        id: 's1_2026-12',
        periodo: '2026-12',
        socioNombre: 'PEREZ, JUAN',
        socioCodigo: '1001',
        socioDni: '35111222',
        tarifaNombre: 'Infantil (Rugby)',
        montoOriginal: 15000,
        montoPagado: 15000,
        estado: 'pagada',
        metodoPago: 'EFECTIVO',
        fechaPago: '2026-12-24'
      }
    ]
    const anulaciones = [
      {
        id: 'an-1',
        cuotaId: 's1_2026-12',
        periodo: '2026-12',
        socioNombre: 'PEREZ, JUAN',
        socioCodigo: '1001',
        socioDni: '35111222',
        tarifaNombre: 'Infantil (Rugby)',
        montoOriginal: 15000,
        montoAnulado: 13500,
        metodoPago: 'TARJETA_CREDITO',
        fechaPagoOriginal: '2026-12-24',
        fechaAnulacion: '2026-12-24',
        anuladoPorUid: 'u-cajero',
        anuladoPorEmail: 'cajero@club.com',
        anuladoPorNombre: 'CARLOS CAJERO',
        anuladoPorRol: 'cajero',
        motivo: 'Se cobró con método equivocado'
      }
    ]

    const res = buildResumenPlanillaImputada(cobros, {}, anulaciones)
    expect(res.rows).toHaveLength(2)
    expect(res.totalCantidad).toBe(1)
    expect(res.totalCobrado).toBe(15000)
    expect(res.totalAnulaciones).toBe(1)
    expect(res.montoAnuladoInformativo).toBe(13500)

    const tc = res.resumenPorMetodo.find((m) => m.id === 'TARJETA_CREDITO')
    expect(tc).toMatchObject({ cantidad: 0, total: 0 })

    const soloAnulaciones = buildResumenPlanillaImputada(cobros, { tipo: 'ANULACION' }, anulaciones)
    expect(soloAnulaciones.rows).toHaveLength(1)
    expect(soloAnulaciones.rows[0].anuladoPorNombre).toBe('CARLOS CAJERO')
    expect(soloAnulaciones.totalCobrado).toBe(0)

    const csv = buildPlanillaImputadaCSV(res.rows)
    expect(csv).toContain('ANULACION;2026-12-24;2026-12-24;2026-12;1001;35111222;PEREZ, JUAN;Infantil (Rugby);Tarjeta de Crédito (-10%);15000;13500;0;;CARLOS CAJERO (cajero@club.com);Se cobró con método equivocado')
  })

  it('impone regla FIFO: siempre habilita cobrar únicamente la cuota impaga más antigua', () => {
    const cuotas = [
      { id: 'c-pagada', periodo: '2026-07', estado: 'pagada' },
      { id: 'c-oct', periodo: '2026-10', estado: 'pendiente' },
      { id: 'c-ago', periodo: '2026-08', estado: 'pendiente' },
      { id: 'c-sep', periodo: '2026-09', estado: 'pendiente' }
    ]

    const proxima = getProximaCuotaCobrable(cuotas)
    expect(proxima?.id).toBe('c-ago')
    expect(esProximaCuotaCobrable(cuotas[2], cuotas)).toBe(true)
    expect(esProximaCuotaCobrable(cuotas[1], cuotas)).toBe(false)
    expect(esProximaCuotaCobrable(cuotas[3], cuotas)).toBe(false)
    expect(esProximaCuotaCobrable(cuotas[0], cuotas)).toBe(false)
  })

  it('trata cuotas ajustadas como canceladas en deuda/FIFO, las incluye como AJUSTE ($0) en planilla y CSV y permite anularlas por rol', () => {
    const today = new Date(2026, 11, 24)
    const cuotaAjustadaHoy = {
      id: 's1_2026-10',
      periodo: '2026-10',
      socioNombre: 'PEREZ, JUAN',
      socioCodigo: '1001',
      socioDni: '35111222',
      tarifaCodigo: 'RUGBY_INFANTIL',
      tarifaNombre: 'Infantil (Rugby)',
      montoOriginal: 15000,
      montoPagado: 0,
      montoCondonado: 15000,
      estado: 'ajustada',
      metodoPago: 'AJUSTE',
      fechaPago: '2026-12-24',
      fechaAjuste: '2026-12-24',
      motivoAjuste: 'Accidente deportivo en recuperación',
      ajustadoPorUid: 'caj-1',
      ajustadoPorEmail: 'cajero@lospinos.com',
      ajustadoPorNombre: 'CARLOS CAJERO',
      ajustadoPorRol: 'cajero'
    }
    const cuotaPendiente = {
      id: 's1_2026-11',
      periodo: '2026-11',
      tarifaCodigo: 'RUGBY_INFANTIL',
      montoOriginal: 15000,
      estado: 'pendiente'
    }
    const cuotaPagada = {
      id: 's1_2026-09',
      periodo: '2026-09',
      socioNombre: 'PEREZ, JUAN',
      tarifaCodigo: 'RUGBY_INFANTIL',
      tarifaNombre: 'Infantil (Rugby)',
      montoOriginal: 15000,
      montoPagado: 15000,
      estado: 'pagada',
      metodoPago: 'EFECTIVO',
      fechaPago: '2026-12-24'
    }

    expect(isCuotaCancelada(cuotaAjustadaHoy)).toBe(true)

    // No genera deuda y habilita FIFO para la cuota siguiente (2026-11)
    const deuda = evaluarEstadoDeudaSocio({ actividadId: 'RUGBY' }, [cuotaAjustadaHoy], tarifasMap, today)
    expect(deuda.estadoCuenta).toBe('al_dia')
    expect(deuda.totalAdeudado).toBe(0)
    expect(getProximaCuotaCobrable([cuotaAjustadaHoy, cuotaPendiente])?.id).toBe('s1_2026-11')

    // Anulación de ajuste respeta misma regla por rol/fecha
    expect(puedeAnularCobro(cuotaAjustadaHoy, ['cajero'], '2026-12-24')).toBe(true)
    expect(puedeAnularCobro(cuotaAjustadaHoy, ['cajero'], '2026-12-25')).toBe(false)
    expect(puedeAnularCobro(cuotaAjustadaHoy, ['admin'], '2026-12-25')).toBe(true)

    // Planilla Imputada: AJUSTE no suma a Total Imputado ni a métodos de pago
    const planilla = buildResumenPlanillaImputada([cuotaPagada, cuotaAjustadaHoy], {}, [])
    expect(planilla.totalCantidad).toBe(1)
    expect(planilla.totalCobrado).toBe(15000)
    expect(planilla.totalAjustes).toBe(1)
    expect(planilla.montoAjustadoInformativo).toBe(15000)

    const soloAjustes = buildResumenPlanillaImputada([cuotaPagada, cuotaAjustadaHoy], { tipo: 'AJUSTE' }, [])
    expect(soloAjustes.rows).toHaveLength(1)
    expect(soloAjustes.rows[0].tipo).toBe('AJUSTE')
    expect(soloAjustes.totalCobrado).toBe(0)

    // CSV: tipo AJUSTE con Importe Efectivo = 0, responsable y motivo
    const csv = buildPlanillaImputadaCSV(soloAjustes.rows)
    expect(csv).toContain('AJUSTE;2026-12-24;2026-12-24;2026-10;1001;35111222;PEREZ, JUAN;Infantil (Rugby);Ajuste / Excepción ($0);15000;15000;0;;CARLOS CAJERO (cajero@lospinos.com);Accidente deportivo en recuperación')
  })

  it('planifica la facturación masiva respetando calendario por planPago (Ene/Dic solo Tarjeta, Feb–Nov ambos) e idempotencia', () => {
    expect(normalizePlanPago('')).toBe('EFECTIVO_TRANSFERENCIA')
    expect(normalizePlanPago('TARJETA_CREDITO')).toBe('TARJETA_CREDITO')
    expect(planIncluyeMes('EFECTIVO_TRANSFERENCIA', '01')).toBe(false)
    expect(planIncluyeMes('EFECTIVO_TRANSFERENCIA', '12')).toBe(false)
    expect(planIncluyeMes('EFECTIVO_TRANSFERENCIA', '05')).toBe(true)
    expect(planIncluyeMes('TARJETA_CREDITO', '01')).toBe(true)
    expect(planIncluyeMes('TARJETA_CREDITO', '12')).toBe(true)

    const socios = [
      { id: 's-ef', apellido: 'PEREZ', nombre: 'JUAN', estado: 'activo', actividadId: 'RUGBY', nacimiento: '2015-03-01', planPago: 'EFECTIVO_TRANSFERENCIA' },
      { id: 's-tc', apellido: 'GOMEZ', nombre: 'ANA', estado: 'activo', actividadId: 'RUGBY', nacimiento: '2015-03-01', planPago: 'TARJETA_CREDITO' },
      { id: 's-ya', apellido: 'RUIZ', nombre: 'LUIS', estado: 'activo', actividadId: 'ADHERENTE', planPago: 'TARJETA_CREDITO' },
      { id: 's-col', apellido: 'COLAB', nombre: 'MARIA', estado: 'activo', actividadId: 'COLABORADOR', cobraCuota: false },
      { id: 's-baja', apellido: 'BAJA', nombre: 'PEDRO', estado: 'baja', actividadId: 'ADHERENTE' }
    ]

    // Enero: solo Tarjeta sin emitir ('s-tc'); 's-ef' queda fuera de calendario; 's-ya' ya emitido
    const planEnero = planificarFacturacionMasiva({
      socios,
      cuotasDelPeriodo: [{ id: 's-ya_2026-01', socioId: 's-ya', periodo: '2026-01', estado: 'pendiente' }],
      tarifasMap,
      anio: 2026,
      mes: '01'
    })
    expect(planEnero.esMesSoloTarjeta).toBe(true)
    expect(planEnero.aEmitir.map((x) => x.socioId)).toEqual(['s-tc'])
    expect(planEnero.aEmitir[0].montoOriginal).toBe(13500) // Rugby Infantil -10%
    expect(planEnero.fueraCalendario.map((x) => x.id)).toEqual(['s-ef'])
    expect(planEnero.yaEmitidos.map((x) => x.id)).toEqual(['s-ya'])
    expect(planEnero.exentos.map((x) => x.id)).toEqual(['s-col'])
    expect(planEnero.inactivos.map((x) => x.id)).toEqual(['s-baja'])

    // Mayo: emite tanto Efectivo como Tarjeta (excepto los ya emitidos/exentos/inactivos)
    const planMayo = planificarFacturacionMasiva({
      socios,
      cuotasDelPeriodo: [],
      tarifasMap,
      anio: 2026,
      mes: '05'
    })
    expect(planMayo.esMesSoloTarjeta).toBe(false)
    expect(planMayo.aEmitir).toHaveLength(3)
    expect(planMayo.fueraCalendario).toHaveLength(0)
    expect(planMayo.totalMontoProyectado).toBe(15000 + 13500 + 18900) // 15k Ef + 13.5k TC + 21k*0.9 TC
  })

  it('valida exclusividad de Grupos Familiares, calcula Base + adicionales deportivos y factura solo al titular', () => {
    const titular = {
      id: 's-tit',
      uid: 'uid-tit',
      apellido: 'PAROLA',
      nombre: 'PABLO',
      estado: 'activo',
      actividadId: 'ADHERENTE',
      planPago: 'EFECTIVO_TRANSFERENCIA',
      grupoFamiliarId: 'gf-1',
      grupoFamiliarRol: 'titular',
      grupoFamiliarTitularId: 's-tit'
    }
    const hijaHockeyInf = {
      id: 's-h1',
      uid: 'uid-h1',
      apellido: 'PAROLA',
      nombre: 'SOFIA',
      estado: 'activo',
      actividadId: 'HOCKEY',
      nacimiento: '2015-05-01', // Hockey Infantil -> adicional $7.500
      grupoFamiliarId: 'gf-1',
      grupoFamiliarRol: 'asociado',
      grupoFamiliarTitularId: 's-tit'
    }
    const hijoHockeyCad = {
      id: 's-h2',
      uid: 'uid-h2',
      apellido: 'PAROLA',
      nombre: 'LUCAS',
      estado: 'activo',
      actividadId: 'HOCKEY',
      nacimiento: '2010-05-01', // Hockey Cadete -> adicional $13.500
      grupoFamiliarId: 'gf-1',
      grupoFamiliarRol: 'asociado',
      grupoFamiliarTitularId: 's-tit'
    }
    const libre = {
      id: 's-libre',
      apellido: 'GOMEZ',
      nombre: 'ANA',
      estado: 'activo',
      actividadId: 'ADHERENTE',
      grupoFamiliarId: ''
    }

    expect(esTitularGrupoFamiliar(titular)).toBe(true)
    expect(esIntegranteAsociadoGrupo(hijaHockeyInf)).toBe(true)

    // Un socio asociado en gf-1 NO puede ser cabeza de otro grupo
    const invalidoCabeza = validarComposicionGrupoFamiliar({
      titularSocio: hijaHockeyInf,
      asociadosSocios: [libre],
      grupoIdActual: null
    })
    expect(invalidoCabeza.valid).toBe(false)
    expect(invalidoCabeza.errors[0]).toContain('ya forma parte de otro grupo familiar')

    // Un titular de gf-1 NO puede agregarse como asociado de otro grupo
    const invalidoAsociado = validarComposicionGrupoFamiliar({
      titularSocio: libre,
      asociadosSocios: [titular],
      grupoIdActual: null
    })
    expect(invalidoAsociado.valid).toBe(false)

    // Cálculo cuota familiar: Base $91.000 + $7.500 (Infantil Hockey) + $13.500 (Cadete Hockey) = $112.000
    const calcEf = calcularCuotaGrupoFamiliar({
      titular,
      asociados: [hijaHockeyInf, hijoHockeyCad],
      tarifasMap,
      anioReferencia: 2026,
      metodoPago: 'EFECTIVO_TRANSFERENCIA'
    })
    expect(calcEf.baseGrupo).toBe(91000)
    expect(calcEf.totalAdicionales).toBe(21000)
    expect(calcEf.totalFinal).toBe(112000)
    expect(calcEf.integrantesUids).toEqual(['uid-tit', 'uid-h1', 'uid-h2'])

    const calcTc = calcularCuotaGrupoFamiliar({
      titular,
      asociados: [hijaHockeyInf, hijoHockeyCad],
      tarifasMap,
      anioReferencia: 2026,
      metodoPago: 'TARJETA_CREDITO'
    })
    expect(calcTc.totalFinal).toBe(100800) // 112.000 * 0.9

    // Facturación Masiva: emite solo al titular ($112.000) y al socio libre ($21.000); omite los 2 asociados
    const plan = planificarFacturacionMasiva({
      socios: [titular, hijaHockeyInf, hijoHockeyCad, libre],
      cuotasDelPeriodo: [],
      tarifasMap,
      anio: 2026,
      mes: '05'
    })
    expect(plan.aEmitir.map((x) => x.socioId)).toEqual(['s-libre', 's-tit'])
    expect(plan.cubiertosPorGrupo.map((x) => x.id)).toEqual(['s-h1', 's-h2'])
    expect(plan.totalMontoProyectado).toBe(112000 + 21000)
  })
})
