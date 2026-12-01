import jsPDF from 'jspdf';

// Formato institucional del reporte de evento (mismos colores y encabezado).
const AZUL = [31, 78, 121];
const AZUL_MEDIO = [68, 114, 196];
const VERDE = [155, 187, 89];
const NARANJA = [237, 125, 49];
const GRIS_TEXTO = [51, 51, 51];
const GRIS_CLARO = [242, 242, 242];
const GRIS_BORDE = [189, 189, 189];
const BLANCO = [255, 255, 255];

const MARGEN = 15;
const ANCHO_PAGINA = 210;
const ALTO_PAGINA = 297;
const LIMITE_Y = ALTO_PAGINA - 22;

const numero = (valor) => (valor == null ? '—' : String(valor));
const decimales = (valor) => (valor == null ? '—' : Number(valor).toFixed(2));
const porcentaje = (valor) => (valor == null ? '—' : `${valor > 0 ? '+' : ''}${valor} %`);
const fechaLarga = (iso) => (iso
  ? new Date(iso).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })
  : '—');

class Lienzo {
  constructor() {
    this.pdf = new jsPDF('p', 'mm', 'a4');
    this.y = 0;
  }

  nuevaPagina() {
    this.pdf.addPage();
    this.y = 22;
  }

  asegurar(alto) {
    if (this.y + alto > LIMITE_Y) this.nuevaPagina();
  }

  seccion(titulo) {
    this.asegurar(16);
    this.pdf.setFillColor(...AZUL);
    this.pdf.rect(MARGEN, this.y, ANCHO_PAGINA - 2 * MARGEN, 8, 'F');
    this.pdf.setTextColor(...BLANCO);
    this.pdf.setFont(undefined, 'bold');
    this.pdf.setFontSize(12);
    this.pdf.text(titulo, MARGEN + 3, this.y + 5.6);
    this.y += 13;
    this.pdf.setTextColor(...GRIS_TEXTO);
    this.pdf.setFont(undefined, 'normal');
  }

  subtitulo(texto) {
    this.asegurar(10);
    this.pdf.setFont(undefined, 'bold');
    this.pdf.setFontSize(10);
    this.pdf.setTextColor(...AZUL);
    this.pdf.text(texto, MARGEN, this.y + 4);
    this.y += 8;
    this.pdf.setTextColor(...GRIS_TEXTO);
    this.pdf.setFont(undefined, 'normal');
  }

  parrafo(texto) {
    this.pdf.setFontSize(9.5);
    const lineas = this.pdf.splitTextToSize(texto, ANCHO_PAGINA - 2 * MARGEN);
    this.asegurar(lineas.length * 5 + 2);
    this.pdf.text(lineas, MARGEN, this.y + 4);
    this.y += lineas.length * 5 + 2;
  }

  /** Tarjetas de resumen en fila: [{ etiqueta, valor, color }] */
  tarjetas(items) {
    this.asegurar(24);
    const ancho = (ANCHO_PAGINA - 2 * MARGEN - (items.length - 1) * 4) / items.length;
    items.forEach((it, i) => {
      const x = MARGEN + i * (ancho + 4);
      this.pdf.setFillColor(...(it.color || AZUL_MEDIO));
      this.pdf.roundedRect(x, this.y, ancho, 20, 2, 2, 'F');
      this.pdf.setTextColor(...BLANCO);
      this.pdf.setFont(undefined, 'bold');
      this.pdf.setFontSize(16);
      this.pdf.text(numero(it.valor), x + ancho / 2, this.y + 9, { align: 'center' });
      this.pdf.setFont(undefined, 'normal');
      this.pdf.setFontSize(8);
      this.pdf.text(it.etiqueta, x + ancho / 2, this.y + 16, { align: 'center' });
    });
    this.pdf.setTextColor(...GRIS_TEXTO);
    this.y += 26;
  }

  /** Tabla con encabezado azul y filas alternas. */
  tabla(encabezados, filas, anchos) {
    const total = anchos.reduce((a, b) => a + b, 0);
    const escala = (ANCHO_PAGINA - 2 * MARGEN) / total;
    const cols = anchos.map((a) => a * escala);
    const altoFila = 6.5;

    const cabecera = () => {
      this.asegurar(altoFila + 2);
      this.pdf.setFillColor(...AZUL_MEDIO);
      this.pdf.rect(MARGEN, this.y, ANCHO_PAGINA - 2 * MARGEN, altoFila, 'F');
      this.pdf.setTextColor(...BLANCO);
      this.pdf.setFont(undefined, 'bold');
      this.pdf.setFontSize(8.5);
      let x = MARGEN;
      encabezados.forEach((h, i) => {
        this.pdf.text(String(h), x + 2, this.y + 4.4);
        x += cols[i];
      });
      this.y += altoFila;
      this.pdf.setTextColor(...GRIS_TEXTO);
      this.pdf.setFont(undefined, 'normal');
    };

    cabecera();
    filas.forEach((fila, idx) => {
      if (this.y + altoFila > LIMITE_Y) {
        this.nuevaPagina();
        cabecera();
      }
      if (idx % 2 === 0) {
        this.pdf.setFillColor(...GRIS_CLARO);
        this.pdf.rect(MARGEN, this.y, ANCHO_PAGINA - 2 * MARGEN, altoFila, 'F');
      }
      this.pdf.setFontSize(8.5);
      let x = MARGEN;
      fila.forEach((v, i) => {
        const texto = this.pdf.splitTextToSize(String(v ?? '—'), cols[i] - 4)[0] || '';
        this.pdf.text(texto, x + 2, this.y + 4.4);
        x += cols[i];
      });
      this.y += altoFila;
    });
    this.pdf.setDrawColor(...GRIS_BORDE);
    this.pdf.line(MARGEN, this.y, ANCHO_PAGINA - MARGEN, this.y);
    this.y += 5;
  }

  /**
   * Gráfica de barras verticales agrupadas.
   * series: [{ nombre, color, valores: [] }], etiquetas: []
   */
  barrasAgrupadas(titulo, etiquetas, series) {
    const alto = 62;
    this.asegurar(alto + 10);
    this.subtitulo(titulo);
    const x0 = MARGEN + 8;
    const ancho = ANCHO_PAGINA - 2 * MARGEN - 12;
    const y0 = this.y + alto - 10;
    const maximo = Math.max(1, ...series.flatMap((s) => s.valores.map((v) => v || 0)));
    const escalaY = (alto - 22) / maximo;
    this.pdf.setDrawColor(...GRIS_BORDE);
    this.pdf.line(x0, y0, x0 + ancho, y0);

    const grupoAncho = ancho / etiquetas.length;
    const barra = Math.min(12, (grupoAncho * 0.7) / series.length);
    etiquetas.forEach((et, g) => {
      const gx = x0 + g * grupoAncho + (grupoAncho - barra * series.length) / 2;
      series.forEach((s, k) => {
        const v = s.valores[g] || 0;
        const h = v * escalaY;
        this.pdf.setFillColor(...s.color);
        this.pdf.rect(gx + k * barra, y0 - h, barra - 1, h, 'F');
        this.pdf.setFontSize(7);
        this.pdf.setTextColor(...GRIS_TEXTO);
        this.pdf.text(String(v), gx + k * barra + (barra - 1) / 2, y0 - h - 1, { align: 'center' });
      });
      this.pdf.setFontSize(7.5);
      const nombre = this.pdf.splitTextToSize(String(et), grupoAncho - 2)[0] || '';
      this.pdf.text(nombre, x0 + g * grupoAncho + grupoAncho / 2, y0 + 4, { align: 'center' });
    });

    // Leyenda
    let lx = x0;
    series.forEach((s) => {
      this.pdf.setFillColor(...s.color);
      this.pdf.rect(lx, this.y + 1, 3, 3, 'F');
      this.pdf.setFontSize(8);
      this.pdf.text(s.nombre, lx + 4.5, this.y + 3.6);
      lx += 45;
    });
    this.y += alto;
  }

  /** Barras horizontales (ranking u otras listas ordenadas). */
  barrasHorizontales(titulo, items, colorBarra = VERDE, maximoValor = 5) {
    const alto = items.length * 7 + 12;
    this.asegurar(alto);
    this.subtitulo(titulo);
    const x0 = MARGEN + 62;
    const anchoMax = ANCHO_PAGINA - 2 * MARGEN - 80;
    items.forEach((it, i) => {
      const y = this.y + i * 7;
      this.pdf.setFontSize(8);
      const nombre = this.pdf.splitTextToSize(String(it.etiqueta), 58)[0] || '';
      this.pdf.text(nombre, MARGEN, y + 4);
      const ancho = Math.max(0, ((it.valor || 0) / maximoValor) * anchoMax);
      this.pdf.setFillColor(...colorBarra);
      this.pdf.rect(x0, y + 0.8, ancho, 4.5, 'F');
      this.pdf.text(decimales(it.valor), x0 + ancho + 2, y + 4);
    });
    this.y += alto;
  }

  pie() {
    const total = this.pdf.internal.getNumberOfPages();
    for (let p = 1; p <= total; p += 1) {
      this.pdf.setPage(p);
      this.pdf.setDrawColor(...GRIS_BORDE);
      this.pdf.line(MARGEN, ALTO_PAGINA - 14, ANCHO_PAGINA - MARGEN, ALTO_PAGINA - 14);
      this.pdf.setFontSize(8);
      this.pdf.setTextColor(...GRIS_TEXTO);
      this.pdf.text('Expo-software · Universidad Popular del Cesar', MARGEN, ALTO_PAGINA - 9);
      this.pdf.text(`Página ${p} de ${total}`, ANCHO_PAGINA - MARGEN, ALTO_PAGINA - 9, { align: 'right' });
    }
  }
}

const encabezadoPortada = (lienzo, evento) => {
  const pdf = lienzo.pdf;
  pdf.setFillColor(...AZUL);
  pdf.rect(0, 0, ANCHO_PAGINA, 45, 'F');
  pdf.setTextColor(...BLANCO);
  pdf.setFont(undefined, 'bold');
  pdf.setFontSize(22);
  pdf.text('REPORTE GENERAL DEL PROGRAMA', ANCHO_PAGINA / 2, 18, { align: 'center' });
  pdf.setFontSize(12);
  pdf.setFont(undefined, 'normal');
  pdf.text(evento.nombre_evento, ANCHO_PAGINA / 2, 28, { align: 'center' });
  pdf.setFontSize(9);
  pdf.text(
    `${fechaLarga(evento.fecha_inicio)} al ${fechaLarga(evento.fecha_fin)} · ${evento.lugar || ''}`,
    ANCHO_PAGINA / 2, 37, { align: 'center' },
  );
  pdf.setTextColor(...GRIS_TEXTO);
  lienzo.y = 55;
};

/** Genera el PDF unificado a partir del reporte general del backend. */
export function construirReporteUnificado(reporte) {
  const { evento, evento_anterior: anterior, metricas: m, comparacion, proyectos, ranking_jurado: ranking } = reporte;
  const lienzo = new Lienzo();
  encabezadoPortada(lienzo, evento);

  lienzo.tarjetas([
    { etiqueta: 'Proyectos registrados', valor: m.proyectos_total, color: AZUL },
    { etiqueta: 'Proyectos aprobados', valor: m.proyectos_aprobados, color: AZUL_MEDIO },
    { etiqueta: 'Asistentes únicos', valor: m.asistentes_unicos, color: VERDE },
    { etiqueta: 'Nuevos usuarios', valor: m.nuevos_usuarios, color: NARANJA },
  ]);
  lienzo.parrafo(`Estado del evento: ${evento.estado}. ${evento.descripcion || ''}`.trim());

  // 1. Comparación
  lienzo.seccion('1. Comparación con el evento anterior');
  if (anterior) {
    lienzo.parrafo(`Evento anterior: ${anterior.nombre_evento} (${fechaLarga(anterior.fecha_inicio)}).`);
    lienzo.barrasAgrupadas(
      'Evento actual frente al anterior',
      comparacion.map((c) => c.metrica),
      [
        { nombre: 'Actual', color: AZUL_MEDIO, valores: comparacion.map((c) => c.actual) },
        { nombre: 'Anterior', color: GRIS_BORDE, valores: comparacion.map((c) => c.anterior || 0) },
      ],
    );
  } else {
    lienzo.parrafo('No hay un evento anterior registrado para comparar.');
  }
  lienzo.tabla(
    ['Métrica', 'Actual', 'Anterior', 'Diferencia', 'Variación'],
    comparacion.map((c) => [c.metrica, numero(c.actual), numero(c.anterior), numero(c.diferencia), porcentaje(c.porcentaje)]),
    [40, 14, 14, 16, 16],
  );

  // 2. Proyectos
  lienzo.seccion('2. Proyectos');
  const estados = Object.entries(m.proyectos_por_estado);
  lienzo.barrasAgrupadas(
    'Proyectos por estado',
    estados.map(([e]) => e),
    [{ nombre: 'Proyectos', color: AZUL_MEDIO, valores: estados.map(([, n]) => n) }],
  );
  const porArea = Object.entries(proyectos.reduce((acc, p) => {
    const k = p.area || 'Sin área';
    acc[k] = (acc[k] || 0) + 1;
    return acc;
  }, {})).sort((a, b) => b[1] - a[1]);
  lienzo.subtitulo('Proyectos por área temática');
  lienzo.tabla(['Área temática', 'Proyectos'], porArea.map(([k, n]) => [k, n]), [70, 20]);
  const materias = reporte.materias || [];
  if (materias.length > 0) {
    lienzo.barrasHorizontales(
      'Proyectos por materia',
      materias.slice(0, 12).map((x) => ({ etiqueta: x.materia, valor: x.proyectos })),
      AZUL_MEDIO,
      Math.max(...materias.map((x) => x.proyectos)),
    );
  }
  lienzo.subtitulo('Listado de proyectos');
  lienzo.tabla(
    ['Proyecto', 'Estado', 'Área', 'Línea', 'Integrantes'],
    proyectos.map((p) => [p.titulo_proyecto, p.estado, p.area, p.linea, p.integrantes]),
    [38, 14, 18, 14, 40],
  );

  // 3. Asistencia
  lienzo.seccion('3. Asistencia y usuarios');
  const roles = Object.entries(m.asistencia_por_rol);
  lienzo.barrasAgrupadas(
    'Asistencia por rol',
    roles.map(([r]) => r),
    [{ nombre: 'Asistentes', color: VERDE, valores: roles.map(([, n]) => n) }],
  );
  lienzo.parrafo(`Asistentes únicos: ${m.asistentes_unicos}. Nuevos usuarios (primera vez en un evento): ${m.nuevos_usuarios}.`);
  const porHora = reporte.asistencia_por_hora || [];
  if (porHora.length > 0) {
    lienzo.barrasAgrupadas(
      'Asistencia por hora de ingreso',
      porHora.map((h) => h.hora),
      [{ nombre: 'Ingresos', color: AZUL_MEDIO, valores: porHora.map((h) => h.asistencias) }],
    );
  }
  const certificados = reporte.certificados || { emitidos: 0, personas: 0 };
  lienzo.tarjetas([
    { etiqueta: 'Certificados emitidos', valor: certificados.emitidos, color: VERDE },
    { etiqueta: 'Personas con certificado', valor: certificados.personas, color: AZUL_MEDIO },
  ]);

  // 4. Calificaciones de jurado
  lienzo.seccion('4. Calificaciones de jurado');
  lienzo.tarjetas([
    { etiqueta: 'Calificaciones de jurado', valor: m.calificaciones_jurado, color: AZUL_MEDIO },
    { etiqueta: 'Jurados que calificaron', valor: m.calificadores_jurado, color: VERDE },
    { etiqueta: 'Nota promedio del jurado', valor: decimales(m.nota_promedio_jurado), color: NARANJA },
  ]);

  lienzo.subtitulo('Ranking de proyectos (jurado)');
  if (ranking.length > 0) {
    lienzo.barrasHorizontales(
      'Top 10 por nota promedio del jurado',
      ranking.slice(0, 10).map((r) => ({ etiqueta: `${r.posicion}. ${r.titulo_proyecto}`, valor: r.promedio_jurado })),
      VERDE,
      5,
    );
  } else {
    lienzo.parrafo('Aún no hay proyectos calificados por el jurado.');
  }
  lienzo.tabla(
    ['Pos.', 'Proyecto', 'Promedio', 'Votos'],
    ranking.map((r) => [r.posicion, r.titulo_proyecto, decimales(r.promedio_jurado), r.votos_jurado]),
    [10, 70, 16, 12],
  );

  // 5. Detalle por proyecto
  lienzo.seccion('5. Detalle de calificadores por proyecto');
  const calificados = proyectos.filter((p) => p.calificadores_jurado.length > 0);
  if (calificados.length === 0) lienzo.parrafo('No hay calificaciones de jurado registradas.');
  calificados.forEach((p) => {
    lienzo.subtitulo(p.titulo_proyecto);
    lienzo.tabla(
      ['Jurado', 'Nota'],
      p.calificadores_jurado.map((c) => [c.calificador, decimales(c.nota)]),
      [80, 20],
    );
  });

  lienzo.seccion('6. Listado de asistentes');
  lienzo.tabla(
    ['Nombre', 'Correo', 'Rol', 'Primer ingreso'],
    (reporte.asistentes || []).map((a) => [
      a.nombre,
      a.correo,
      a.rol,
      a.primer_ingreso ? new Date(a.primer_ingreso).toLocaleString('es-CO') : '—',
    ]),
    [34, 42, 16, 22],
  );

  lienzo.pie();
  return lienzo.pdf;
}

/** Nombre de archivo y descarga del PDF unificado. */
export function descargarReporteUnificado(reporte) {
  const pdf = construirReporteUnificado(reporte);
  const base = String(reporte.evento.nombre_evento).replace(/[/:*?"<>|]+/g, '').trim().replace(/\s+/g, '_');
  pdf.save(`Reporte_general_programa_${base}_${new Date().toISOString().split('T')[0]}.pdf`);
}
