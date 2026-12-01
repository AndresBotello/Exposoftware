import { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType } from 'docx';
import { saveAs } from 'file-saver';

const nota = (valor) => (valor == null ? '—' : Number(valor).toFixed(2));
const entero = (valor) => (valor == null ? '—' : String(valor));
const porcentaje = (valor) => (valor == null ? '—' : `${valor > 0 ? '+' : ''}${valor} %`);
const fecha = (iso) => (iso ? new Date(iso).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' }) : '—');

const texto = (t, opciones = {}) => new Paragraph({ children: [new TextRun({ text: t, ...opciones })] });
const subtitulo = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, spacing: { before: 320 }, children: [new TextRun(t)] });
const vineta = (t, negrita = false) => new Paragraph({ bullet: { level: 0 }, children: [new TextRun({ text: t, bold: negrita })] });

const celda = (t, negrita = false) => new TableCell({
  children: [new Paragraph({ children: [new TextRun({ text: String(t), bold: negrita })] })],
  width: { size: 100 / 5, type: WidthType.PERCENTAGE },
});

const tabla = (encabezados, filas) => new Table({
  width: { size: 100, type: WidthType.PERCENTAGE },
  rows: [
    new TableRow({ children: encabezados.map((h) => celda(h, true)) }),
    ...filas.map((f) => new TableRow({ children: f.map((v) => celda(v)) })),
  ],
});

const contar = (lista, clave) => lista.reduce((acc, p) => {
  const k = p[clave] || 'Sin dato';
  acc[k] = (acc[k] || 0) + 1;
  return acc;
}, {});

/** Documento Word del reporte general de un evento (sin voto popular). */
export function construirDocumentoEventoGeneral(reporte) {
  const { evento, evento_anterior: anterior, metricas: m, comparacion, proyectos, ranking_jurado: ranking } = reporte;
  const hijos = [
    new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun('Reporte general del evento')] }),
    texto(`Evento: ${evento.nombre_evento}`, { bold: true }),
    texto(`Fechas: ${fecha(evento.fecha_inicio)} al ${fecha(evento.fecha_fin)}`),
    texto(`Lugar: ${evento.lugar}`),
    texto(`Estado: ${evento.estado}`),
    texto(`Generado: ${new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })}`),
  ];
  if (evento.descripcion) hijos.push(texto(evento.descripcion));

  hijos.push(subtitulo('1. Resumen y comparación con el evento anterior'));
  if (anterior) {
    hijos.push(texto(`Evento anterior: ${anterior.nombre_evento} (${fecha(anterior.fecha_inicio)})`));
  } else {
    hijos.push(texto('No hay un evento anterior registrado para comparar.', { italics: true }));
  }
  hijos.push(tabla(
    ['Métrica', 'Actual', 'Anterior', 'Diferencia', 'Variación'],
    comparacion.map((c) => [c.metrica, entero(c.actual), entero(c.anterior), entero(c.diferencia), porcentaje(c.porcentaje)]),
  ));

  hijos.push(subtitulo('2. Proyectos'));
  hijos.push(vineta(`Registrados: ${m.proyectos_total}`, true));
  hijos.push(vineta(`Aprobados o calificados: ${m.proyectos_aprobados}`));
  Object.entries(m.proyectos_por_estado).forEach(([estado, n]) => hijos.push(vineta(`${estado}: ${n}`)));
  hijos.push(texto('Por área temática:', { bold: true }));
  Object.entries(contar(proyectos, 'area')).forEach(([k, n]) => hijos.push(vineta(`${k}: ${n}`)));
  hijos.push(texto('Por tipo de actividad:', { bold: true }));
  Object.entries(contar(proyectos, 'tipo_actividad')).forEach(([k, n]) => hijos.push(vineta(`${k}: ${n}`)));

  hijos.push(subtitulo('3. Asistencia y usuarios'));
  hijos.push(vineta(`Asistentes únicos: ${m.asistentes_unicos}`, true));
  hijos.push(vineta(`Nuevos usuarios (primera vez en un evento): ${m.nuevos_usuarios}`));
  hijos.push(texto('Asistencia por rol:', { bold: true }));
  Object.entries(m.asistencia_por_rol).forEach(([rol, n]) => hijos.push(vineta(`${rol}: ${n}`)));

  hijos.push(subtitulo('4. Calificaciones de jurado'));
  hijos.push(vineta(`Calificaciones de jurado: ${m.calificaciones_jurado}`, true));
  hijos.push(vineta(`Jurados que calificaron: ${m.calificadores_jurado}`));
  hijos.push(vineta(`Nota promedio del jurado: ${nota(m.nota_promedio_jurado)}`));

  hijos.push(subtitulo('5. Ranking de proyectos (jurado)'));
  if (ranking.length === 0) {
    hijos.push(texto('Aún no hay proyectos calificados por el jurado.', { italics: true }));
  } else {
    hijos.push(tabla(
      ['Posición', 'Proyecto', 'Promedio', 'Votos de jurado'],
      ranking.map((r) => [r.posicion, r.titulo_proyecto, nota(r.promedio_jurado), r.votos_jurado]),
    ));
  }

  hijos.push(subtitulo('6. Detalle por proyecto'));
  proyectos.forEach((p) => {
    hijos.push(new Paragraph({ heading: HeadingLevel.HEADING_3, spacing: { before: 200 }, children: [new TextRun(p.titulo_proyecto)] }));
    hijos.push(texto(`Estado: ${p.estado}${p.area ? ` · Área: ${p.area}` : ''}${p.linea ? ` · Línea: ${p.linea}` : ''}`));
    if (p.integrantes) hijos.push(texto(`Integrantes: ${p.integrantes}`));
    if (p.calificadores_jurado.length === 0) {
      hijos.push(vineta('Sin calificaciones de jurado'));
    } else {
      p.calificadores_jurado.forEach((c) => hijos.push(vineta(`${c.calificador}: ${nota(c.nota)}`)));
      hijos.push(vineta(`Promedio del jurado: ${nota(p.promedio_jurado)}`, true));
    }
  });

  return new Document({
    creator: 'Expo-software',
    title: 'Reporte general del evento',
    sections: [{ children: hijos }],
    styles: { default: { document: { run: { font: 'Calibri', size: 22 } } } },
  });
}

export async function descargarReporteEventoGeneral(reporte) {
  const blob = await Packer.toBlob(construirDocumentoEventoGeneral(reporte));
  const base = String(reporte.evento.nombre_evento).replace(/[/:*?"<>|]+/g, '').trim().replace(/\s+/g, '_');
  saveAs(blob, `Reporte_general_${base}_${new Date().toISOString().split('T')[0]}.docx`);
}
