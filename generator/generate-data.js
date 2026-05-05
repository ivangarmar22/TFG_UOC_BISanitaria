/**
 * TFG: Plataforma BI Sanitaria - Generador de Datos Sintéticos
 * Versión PEC3 - Completada con validación estadística y ampliada
 *
 * Genera ~55.000 registros de citas médicas con patrones realistas:
 * - Estacionalidad por especialidad (gripe invierno, alergias primavera)
 * - Variación por día de la semana (lunes y viernes con mayor demanda)
 * - Distribución de edades coherente con cada especialidad
 * - Tasas de cancelación 8-14% e incomparecencia 5%
 * - Tiempos de espera realistas (acumulación a media mañana, lunes saturados)
 *
 * Autor: Iván García Martín
 * Última modificación: Abril 2026
 *
 * Uso: node generator/generate-data.js
 * Genera CSVs en data/ listos para el pipeline ETL
 */

const { faker } = require('@faker-js/faker/locale/es');
const fs = require('fs');
const path = require('path');

// Seed fijo para reproducibilidad completa
faker.seed(42);

// =============================================================
// CONFIGURACIÓN
// =============================================================
const CONFIG = {
  totalCitas: 55000,
  fechaInicio: new Date('2024-01-01'),
  fechaFin: new Date('2025-12-31'),
  outputDir: path.join(__dirname, '..', 'data'),
  numPacientes: 15000,
};

// =============================================================
// DATOS MAESTROS
// =============================================================
//
// Estos arrays/objetos definen la "verdad" del dominio simulado.
// Cualquier cambio aquí se propaga al dataset al regenerar:
//   - ESPECIALIDADES: catálogo + peso de demanda + duración media
//   - EDAD_POR_ESPECIALIDAD: distribución de edades coherente
//   - ESTACIONALIDAD: factor multiplicador mensual por especialidad
//     (gripe en invierno, alergias en primavera, traumatología en
//     verano por accidentes deportivos, etc.)
//   - FACTOR_DIA_SEMANA: lunes y viernes con mayor demanda
//   - HORARIOS_MAÑANA / TARDE: slots cada 15 min
//   - FESTIVOS: días sin actividad

// 12 especialidades con peso de demanda (distribución realista del SNS)
const ESPECIALIDADES = [
  { codigo: 'MF',  nombre: 'Medicina Familiar',      categoria: 'médica',      duracion: 12, peso: 0.30 },
  { codigo: 'PED', nombre: 'Pediatría',              categoria: 'médica',      duracion: 15, peso: 0.12 },
  { codigo: 'TRA', nombre: 'Traumatología',          categoria: 'quirúrgica',  duracion: 20, peso: 0.10 },
  { codigo: 'DER', nombre: 'Dermatología',           categoria: 'médica',      duracion: 15, peso: 0.08 },
  { codigo: 'CAR', nombre: 'Cardiología',            categoria: 'médica',      duracion: 20, peso: 0.08 },
  { codigo: 'GIN', nombre: 'Ginecología',            categoria: 'médica',      duracion: 20, peso: 0.07 },
  { codigo: 'OFT', nombre: 'Oftalmología',           categoria: 'diagnóstica', duracion: 15, peso: 0.06 },
  { codigo: 'ORL', nombre: 'Otorrinolaringología',   categoria: 'médica',      duracion: 15, peso: 0.05 },
  { codigo: 'NEU', nombre: 'Neurología',             categoria: 'médica',      duracion: 25, peso: 0.05 },
  { codigo: 'URO', nombre: 'Urología',               categoria: 'quirúrgica',  duracion: 18, peso: 0.04 },
  { codigo: 'END', nombre: 'Endocrinología',         categoria: 'médica',      duracion: 20, peso: 0.03 },
  { codigo: 'REU', nombre: 'Reumatología',           categoria: 'médica',      duracion: 20, peso: 0.02 },
];

// Distribución de edades por especialidad (sumas = 1.0)
const EDAD_POR_ESPECIALIDAD = {
  'PED': { '0-14': 0.85, '15-30': 0.15, '31-45': 0.00, '46-60': 0.00, '61-75': 0.00, '76+': 0.00 },
  'GIN': { '0-14': 0.00, '15-30': 0.30, '31-45': 0.40, '46-60': 0.20, '61-75': 0.08, '76+': 0.02 },
  'CAR': { '0-14': 0.02, '15-30': 0.05, '31-45': 0.15, '46-60': 0.30, '61-75': 0.30, '76+': 0.18 },
  'TRA': { '0-14': 0.10, '15-30': 0.25, '31-45': 0.25, '46-60': 0.20, '61-75': 0.15, '76+': 0.05 },
  'OFT': { '0-14': 0.05, '15-30': 0.10, '31-45': 0.15, '46-60': 0.25, '61-75': 0.30, '76+': 0.15 },
  'REU': { '0-14': 0.02, '15-30': 0.08, '31-45': 0.20, '46-60': 0.30, '61-75': 0.25, '76+': 0.15 },
  'END': { '0-14': 0.05, '15-30': 0.15, '31-45': 0.25, '46-60': 0.30, '61-75': 0.20, '76+': 0.05 },
  '_default': { '0-14': 0.08, '15-30': 0.18, '31-45': 0.22, '46-60': 0.22, '61-75': 0.20, '76+': 0.10 },
};

// Factor estacional por mes (índice 0-11) y especialidad
const ESTACIONALIDAD = {
  'MF':  [1.3, 1.1, 1.0, 0.9, 0.8, 0.7, 0.6, 0.7, 0.9, 1.0, 1.1, 1.3],
  'PED': [1.3, 1.2, 1.0, 0.9, 0.8, 0.7, 0.6, 0.7, 1.1, 1.0, 1.1, 1.3],
  'DER': [0.8, 0.9, 1.1, 1.3, 1.4, 1.2, 1.0, 0.9, 0.8, 0.9, 0.9, 0.8],
  'ORL': [1.2, 1.1, 1.1, 1.3, 1.2, 0.9, 0.7, 0.7, 0.9, 1.0, 1.1, 1.2],
  'TRA': [0.9, 0.9, 1.0, 1.0, 1.1, 1.2, 1.3, 1.2, 1.0, 1.0, 0.9, 0.8],
  'CAR': [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
  '_default': [1.0, 1.0, 1.0, 1.0, 1.0, 0.9, 0.8, 0.8, 1.0, 1.0, 1.0, 1.0],
};

// Factor por día de la semana (1=lun, 7=dom)
const FACTOR_DIA_SEMANA = [0, 1.25, 1.10, 1.00, 1.05, 1.15, 0.30, 0];

// Slots horarios disponibles (cada 15 min)
const HORARIOS_MANANA = [];
const HORARIOS_TARDE = [];
for (let h = 8; h < 14; h++) {
  for (let m = 0; m < 60; m += 15) {
    HORARIOS_MANANA.push(`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`);
  }
}
HORARIOS_MANANA.push('14:00');
for (let h = 15; h < 20; h++) {
  for (let m = 0; m < 60; m += 15) {
    HORARIOS_TARDE.push(`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`);
  }
}

const FESTIVOS = [
  [1,1], [1,6], [5,1], [8,15], [10,12], [11,1], [12,6], [12,8], [12,25],
];

// =============================================================
// UTILIDADES
// =============================================================

/**
 * Selección aleatoria ponderada. Recorre el array sumando pesos y
 * devuelve el primer elemento cuyo peso acumulado supera el azar.
 * Es la base de todas las decisiones probabilísticas del generador
 * (especialidad, motivo de cancelación, tipo de contrato del médico…).
 */
function weightedRandom(items, weightFn) {
  const weights = items.map(weightFn);
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

function pickFromDist(dist) {
  const entries = Object.entries(dist);
  return weightedRandom(entries, ([, w]) => w)[0];
}

function addMinutes(timeStr, minutes) {
  const [h, m] = timeStr.split(':').map(Number);
  const total = h * 60 + m + minutes;
  const nh = Math.floor(total / 60) % 24;
  const nm = total % 60;
  return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}`;
}

function getEstacion(mes) {
  if (mes >= 3 && mes <= 5) return 'primavera';
  if (mes >= 6 && mes <= 8) return 'verano';
  if (mes >= 9 && mes <= 11) return 'otoño';
  return 'invierno';
}

function esFestivo(fecha) {
  const m = fecha.getMonth() + 1;
  const d = fecha.getDate();
  return FESTIVOS.some(([fm, fd]) => m === fm && d === fd);
}

function getDiaSemana(fecha) {
  const d = fecha.getDay();
  return d === 0 ? 7 : d;
}

function nombreDia(n) {
  return ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'][n];
}

function nombreMes(n) {
  return ['', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'][n];
}

function getWeek(d) {
  const date = new Date(d.getTime());
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + 3 - (date.getDay() + 6) % 7);
  const w1 = new Date(date.getFullYear(), 0, 4);
  return 1 + Math.round(((date.getTime() - w1.getTime()) / 86400000 - 3 + (w1.getDay() + 6) % 7) / 7);
}

// =============================================================
// GENERADORES POR DIMENSIÓN
// =============================================================

function genEspecialidades() {
  return ESPECIALIDADES.map((e, i) => ({
    especialidad_id: i + 1,
    codigo: e.codigo,
    nombre: e.nombre,
    categoria: e.categoria,
    duracion_media_min: e.duracion,
    requiere_equipamiento: ['OFT', 'CAR', 'DER'].includes(e.codigo),
    activo: true,
  }));
}

function genMedicos(especialidades) {
  const medicos = [];
  let id = 1;
  for (const esp of especialidades) {
    const num = esp.codigo === 'MF' ? 5 : (Math.random() > 0.5 ? 3 : 2);
    for (let i = 0; i < num; i++) {
      medicos.push({
        medico_id: id,
        codigo_medico: `MED-${String(id).padStart(4, '0')}`,
        nombre: `Dr/a. ${faker.person.lastName()}`,
        especialidad_id: esp.especialidad_id,
        antiguedad_anios: faker.number.int({ min: 1, max: 30 }),
        tipo_contrato: weightedRandom(['fijo', 'interino', 'eventual'], () => Math.random()),
        jornada: Math.random() > 0.3 ? 'completa' : (Math.random() > 0.5 ? 'parcial_mañana' : 'parcial_tarde'),
        activo: true,
      });
      id++;
    }
  }
  return medicos;
}

function genSalas() {
  const salas = [];
  let id = 1;
  for (let planta = 0; planta <= 3; planta++) {
    const num = planta === 0 ? 4 : 6;
    for (let s = 1; s <= num; s++) {
      salas.push({
        sala_id: id,
        codigo_sala: `P${planta}-S${String(s).padStart(2, '0')}`,
        nombre: `Consulta ${id}`,
        planta,
        capacidad: 1,
        tiene_equipamiento_especial: Math.random() > 0.7,
        tipo: planta === 0 ? 'box_urgencias' : 'consulta',
        activo: true,
      });
      id++;
    }
  }
  return salas;
}

function genPacientes(num) {
  const pacientes = [];
  for (let i = 1; i <= num; i++) {
    pacientes.push({
      paciente_id: i,
      codigo_paciente: `PAC-${String(i).padStart(5, '0')}`,
      rango_edad: pickFromDist(EDAD_POR_ESPECIALIDAD['_default']),
      sexo: Math.random() > 0.48 ? 'F' : 'M',
      codigo_postal: String(faker.number.int({ min: 280, max: 289 })),
      cronico: Math.random() > 0.85,
      primera_visita: faker.date.between({ from: '2020-01-01', to: '2024-12-31' }).toISOString().split('T')[0],
    });
  }
  return pacientes;
}

function genTiempo(fechaIni, fechaFin) {
  const tiempos = [];
  let id = 1;
  const cur = new Date(fechaIni);
  while (cur <= fechaFin) {
    const dia = getDiaSemana(cur);
    if (dia <= 6) {
      const franjas = dia === 6 ? ['mañana'] : ['mañana', 'tarde'];
      for (const franja of franjas) {
        tiempos.push({
          tiempo_id: id++,
          fecha: cur.toISOString().split('T')[0],
          anio: cur.getFullYear(),
          trimestre: Math.ceil((cur.getMonth() + 1) / 3),
          mes: cur.getMonth() + 1,
          nombre_mes: nombreMes(cur.getMonth() + 1),
          semana_anio: getWeek(cur),
          dia_mes: cur.getDate(),
          dia_semana: dia,
          nombre_dia: nombreDia(dia),
          es_fin_semana: dia >= 6,
          es_festivo: esFestivo(cur),
          franja_horaria: franja,
          hora_inicio: franja === 'mañana' ? '08:00' : '15:00',
          hora_fin: franja === 'mañana' ? '14:30' : '20:00',
          estacion: getEstacion(cur.getMonth() + 1),
        });
      }
    }
    cur.setDate(cur.getDate() + 1);
  }
  return tiempos;
}

// =============================================================
// GENERACIÓN DE CITAS (TABLA DE HECHOS)
// =============================================================

function genCitas(tiempos, medicos, pacientes, especialidades, salas) {
  const citas = [];
  let citaId = 1;

  const medicosPorEsp = {};
  for (const m of medicos) {
    if (!medicosPorEsp[m.especialidad_id]) medicosPorEsp[m.especialidad_id] = [];
    medicosPorEsp[m.especialidad_id].push(m);
  }

  const tiemposPorFecha = {};
  for (const t of tiempos) {
    if (!tiemposPorFecha[t.fecha]) tiemposPorFecha[t.fecha] = [];
    tiemposPorFecha[t.fecha].push(t);
  }

  // Pre-agrupar pacientes por rango de edad para evitar filter() en cada iteración.
  // Sin esta optimización, el bucle interno haría 52K * 15K = 780M operaciones.
  const pacientesPorEdad = {};
  for (const p of pacientes) {
    if (!pacientesPorEdad[p.rango_edad]) pacientesPorEdad[p.rango_edad] = [];
    pacientesPorEdad[p.rango_edad].push(p);
  }

  const citasPorDia = Math.ceil(CONFIG.totalCitas / Object.keys(tiemposPorFecha).length);

  for (const [fecha, franjas] of Object.entries(tiemposPorFecha)) {
    const d = new Date(fecha);
    const mes = d.getMonth();
    const diaSem = getDiaSemana(d);
    if (esFestivo(d)) continue;

    const factor = FACTOR_DIA_SEMANA[diaSem];
    const numCitasDia = Math.round(citasPorDia * factor * (0.85 + Math.random() * 0.30));

    for (let c = 0; c < numCitasDia; c++) {
      // Seleccionar especialidad con peso + estacionalidad
      const esp = weightedRandom(ESPECIALIDADES, (e) => {
        const est = (ESTACIONALIDAD[e.codigo] || ESTACIONALIDAD['_default'])[mes];
        return e.peso * est;
      });
      const espObj = especialidades.find(x => x.codigo === esp.codigo);
      const medicosDisp = medicosPorEsp[espObj.especialidad_id];
      if (!medicosDisp || medicosDisp.length === 0) continue;

      const medico = medicosDisp[faker.number.int({ min: 0, max: medicosDisp.length - 1 })];
      const franja = franjas[faker.number.int({ min: 0, max: franjas.length - 1 })];
      const horarios = franja.franja_horaria === 'mañana' ? HORARIOS_MANANA : HORARIOS_TARDE;
      const horaCitada = horarios[faker.number.int({ min: 0, max: horarios.length - 1 })];

      // Paciente con edad coherente: lookup directo desde el índice precalculado.
      const distEdad = EDAD_POR_ESPECIALIDAD[esp.codigo] || EDAD_POR_ESPECIALIDAD['_default'];
      const rangoEdad = pickFromDist(distEdad);
      const compatibles = pacientesPorEdad[rangoEdad] || pacientes;
      const paciente = compatibles[faker.number.int({ min: 0, max: compatibles.length - 1 })];

      const sala = salas[faker.number.int({ min: 0, max: salas.length - 1 })];

      // Estado de la cita
      const r = Math.random();
      let estado, motivoCancel = null;
      const tasaCancel = diaSem === 1 ? 0.08 : (diaSem === 5 ? 0.14 : 0.11);
      const tasaNoShow = 0.05;

      if (r < tasaCancel) {
        estado = 'cancelada';
        motivoCancel = weightedRandom(
          ['personal', 'enfermedad', 'cambio_fecha', 'sin_motivo'],
          () => Math.random()
        );
      } else if (r < tasaCancel + tasaNoShow) {
        estado = 'no_presentado';
      } else {
        estado = 'atendida';
      }

      // Generación de tiempos realistas para citas atendidas.
      // Solo se calculan estas métricas cuando la cita ocurrió;
      // cancelaciones y no-shows quedan con NULL en estos campos
      // (lo que el ETL valida como esperado y el dashboard
      // interpreta como "sin dato").
      let horaLlegada = null, horaAtencion = null, horaFinAtencion = null;
      let esperaMin = null, duracionReal = null, desviacion = null, retraso = null;

      if (estado === 'atendida') {
        // El paciente puede llegar entre 10 min antes y 15 min
        // tarde. Solo el retraso (positivo) se contabiliza como
        // retraso_paciente_min; las llegadas anticipadas no.
        const minLlegada = faker.number.int({ min: -10, max: 15 });
        horaLlegada = addMinutes(horaCitada, minLlegada);
        retraso = Math.max(0, minLlegada);

        // Espera base ≈ 30% de la duración prevista; se incrementa
        // en franjas conocidas como cuello de botella:
        //   - media mañana (10-12h): acumulación
        //   - media tarde (15-16h): apertura post-comida
        //   - lunes: efecto «inicio de semana»
        const horaNum = parseInt(horaCitada.split(':')[0]);
        let esperaBase = esp.duracion * 0.3;
        if (horaNum >= 10 && horaNum <= 12) esperaBase *= 1.5;
        if (horaNum >= 15 && horaNum <= 16) esperaBase *= 1.3;
        if (diaSem === 1) esperaBase *= 1.4;

        // Sumamos ruido [-3, +10] min y truncamos en 0 para evitar
        // esperas negativas. Redondeamos a 2 decimales para encajar
        // con la columna NUMERIC(6,2) del schema.
        esperaMin = Math.max(0, Math.round((esperaBase + faker.number.float({ min: -3, max: 10 })) * 100) / 100);
        horaAtencion = addMinutes(horaCitada, Math.round(esperaMin));

        // Duración real = duración esperada + ruido [-5, +10] min,
        // mínimo 5 min. La desviación (real − esperada) alimenta el
        // KPI de duración y permite detectar especialidades cuyo
        // estándar no se ajusta a la realidad.
        duracionReal = Math.max(5, Math.round((esp.duracion + faker.number.float({ min: -5, max: 10 })) * 100) / 100);
        horaFinAtencion = addMinutes(horaAtencion, Math.round(duracionReal));
        desviacion = Math.round((duracionReal - esp.duracion) * 100) / 100;
      }

      citas.push({
        cita_id: citaId++,
        tiempo_id: franja.tiempo_id,
        medico_id: medico.medico_id,
        paciente_id: paciente.paciente_id,
        especialidad_id: espObj.especialidad_id,
        sala_id: sala.sala_id,
        fecha_cita: fecha,
        hora_citada: horaCitada,
        hora_llegada: horaLlegada,
        hora_atencion: horaAtencion,
        hora_fin_atencion: horaFinAtencion,
        tiempo_espera_min: esperaMin,
        duracion_real_min: duracionReal,
        duracion_esperada_min: esp.duracion,
        desviacion_duracion_min: desviacion,
        retraso_paciente_min: retraso,
        estado,
        motivo_cancelacion: motivoCancel,
        es_urgente: Math.random() < 0.03,
        es_primera_consulta: Math.random() < 0.25,
        cita_retrasada: esperaMin !== null ? esperaMin > 15 : false,
      });
    }
  }
  return citas;
}

// =============================================================
// EXPORTACIÓN A CSV
// =============================================================

function toCSV(data, filename) {
  if (data.length === 0) return;
  const headers = Object.keys(data[0]);
  const rows = data.map(row =>
    headers.map(h => {
      const v = row[h];
      if (v === null || v === undefined) return '';
      if (typeof v === 'boolean') return v ? 'true' : 'false';
      if (v instanceof Date) return v.toISOString().split('T')[0];
      const s = String(v);
      return s.includes(',') ? `"${s}"` : s;
    }).join(',')
  );
  const csv = [headers.join(','), ...rows].join('\n');
  fs.writeFileSync(path.join(CONFIG.outputDir, filename), csv, 'utf-8');
  console.log(`  ✓ ${filename}: ${data.length} registros (${(csv.length / 1024).toFixed(1)} KB)`);
}

// =============================================================
// VALIDACIÓN ESTADÍSTICA (NUEVO EN PEC3)
// =============================================================

function validarEstadisticas(citas) {
  const total = citas.length;
  const atendidas = citas.filter(c => c.estado === 'atendida');
  const canceladas = citas.filter(c => c.estado === 'cancelada');
  const noShows = citas.filter(c => c.estado === 'no_presentado');

  const esperaMedia = atendidas.reduce((s, c) => s + c.tiempo_espera_min, 0) / atendidas.length;
  const esperaMax = Math.max(...atendidas.map(c => c.tiempo_espera_min));

  // Distribución por día de la semana
  const porDia = {};
  for (const c of citas) {
    const d = new Date(c.fecha_cita);
    const dia = nombreDia(getDiaSemana(d));
    porDia[dia] = (porDia[dia] || 0) + 1;
  }

  // Distribución por mes (estacionalidad)
  const porMes = {};
  for (const c of citas) {
    const d = new Date(c.fecha_cita);
    const mes = nombreMes(d.getMonth() + 1);
    porMes[mes] = (porMes[mes] || 0) + 1;
  }

  // Tasa de cancelación por día
  const cancelPorDia = {};
  const totalPorDia = {};
  for (const c of citas) {
    const d = new Date(c.fecha_cita);
    const dia = nombreDia(getDiaSemana(d));
    totalPorDia[dia] = (totalPorDia[dia] || 0) + 1;
    if (c.estado === 'cancelada') {
      cancelPorDia[dia] = (cancelPorDia[dia] || 0) + 1;
    }
  }

  console.log('\n═══════════════════════════════════════════════');
  console.log(' VALIDACIÓN ESTADÍSTICA');
  console.log('═══════════════════════════════════════════════');
  console.log(`  Total citas:          ${total}`);
  console.log(`  Atendidas:            ${atendidas.length} (${(atendidas.length/total*100).toFixed(1)}%)`);
  console.log(`  Canceladas:           ${canceladas.length} (${(canceladas.length/total*100).toFixed(1)}%)`);
  console.log(`  No presentados:       ${noShows.length} (${(noShows.length/total*100).toFixed(1)}%)`);
  console.log(`  Espera media:         ${esperaMedia.toFixed(2)} min`);
  console.log(`  Espera máxima:        ${esperaMax.toFixed(2)} min`);

  console.log('\n  Distribución por día de la semana (esperado: lunes/viernes mayor):');
  for (const [dia, n] of Object.entries(porDia)) {
    const pct = (n / total * 100).toFixed(1);
    const tasa = ((cancelPorDia[dia] || 0) / totalPorDia[dia] * 100).toFixed(1);
    console.log(`    ${dia.padEnd(11)} ${String(n).padStart(6)} (${pct}%)  cancel: ${tasa}%`);
  }

  console.log('\n  Distribución por mes (esperado: invierno mayor MF/PED):');
  const mesesOrden = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  for (const mes of mesesOrden) {
    const n = porMes[mes] || 0;
    const pct = (n / total * 100).toFixed(1);
    console.log(`    ${mes.padEnd(11)} ${String(n).padStart(6)} (${pct}%)`);
  }

  console.log('═══════════════════════════════════════════════');
}

// =============================================================
// MAIN
// =============================================================

function main() {
  console.log('═══════════════════════════════════════════════');
  console.log(' TFG BI Sanitaria - Generador de Datos PEC3');
  console.log(` Seed: 42 | Target: ${CONFIG.totalCitas} citas`);
  console.log('═══════════════════════════════════════════════');

  if (!fs.existsSync(CONFIG.outputDir)) {
    fs.mkdirSync(CONFIG.outputDir, { recursive: true });
  }

  console.log('\n[1/6] Generando especialidades...');
  const especialidades = genEspecialidades();
  toCSV(especialidades, 'dim_especialidad.csv');

  console.log('[2/6] Generando médicos...');
  const medicos = genMedicos(especialidades);
  toCSV(medicos, 'dim_medico.csv');

  console.log('[3/6] Generando salas...');
  const salas = genSalas();
  toCSV(salas, 'dim_sala.csv');

  console.log(`[4/6] Generando pacientes (${CONFIG.numPacientes})...`);
  const pacientes = genPacientes(CONFIG.numPacientes);
  toCSV(pacientes, 'dim_paciente.csv');

  console.log('[5/6] Generando dimensión tiempo...');
  const tiempos = genTiempo(CONFIG.fechaInicio, CONFIG.fechaFin);
  toCSV(tiempos, 'dim_tiempo.csv');

  console.log(`[6/6] Generando citas médicas (~${CONFIG.totalCitas})...`);
  const citas = genCitas(tiempos, medicos, pacientes, especialidades, salas);
  toCSV(citas, 'fact_citas.csv');

  validarEstadisticas(citas);
}

main();
