import { useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { Dropdown } from 'primereact/dropdown';
import EventosService from '../../Services/EventosService';
import * as AuthService from '../../Services/AuthService';
import { API_BASE_URL } from '../../utils/constants';
import { descargarReporteUnificado } from '../../utils/reporteUnificado';
import { ordenarEventos, etiquetaEstadoEvento } from '../../utils/eventoActual';

/** Tarjeta del panel principal: elige un evento y descarga su reporte general en Word. */
export default function ReporteGeneralEvento() {
  const [eventos, setEventos] = useState([]);
  const [seleccionado, setSeleccionado] = useState(null);
  const [descargando, setDescargando] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    EventosService.obtenerEventosAdmin()
      .then((lista) => {
        const ordenados = ordenarEventos(Array.isArray(lista) ? lista : []);
        setEventos(ordenados);
        setSeleccionado(ordenados[0] || null);
      })
      .catch(() => setError('No se pudieron cargar los eventos'));
  }, []);

  const idEvento = seleccionado?.id_evento || seleccionado?.id;

  const descargar = async () => {
    if (!idEvento) return;
    setDescargando(true);
    setError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/admin/reportes/evento-general/${idEvento}`, {
        method: 'GET',
        credentials: 'include',
        headers: AuthService.getAuthHeaders(),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || 'No se pudo generar el reporte');
      descargarReporteUnificado(body.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setDescargando(false);
    }
  };

  return (
    <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <h2 className="text-base font-semibold text-gray-900">Reporte general del programa</h2>
      <p className="mt-1 text-sm text-gray-600">
        Un solo PDF con las métricas del evento, la comparación con el evento anterior, gráficas, proyectos, asistencia, calificadores y ranking.
      </p>
      {error && <p className="mt-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3 md:items-end">
        <div className="md:col-span-2">
          <label className="mb-1 block text-sm font-medium text-gray-700">Evento</label>
          <Dropdown
            value={seleccionado}
            onChange={(e) => setSeleccionado(e.value)}
            options={eventos}
            optionLabel={(o) => `${o?.nombre_evento || 'Sin nombre'}${etiquetaEstadoEvento(o) ? ` · ${etiquetaEstadoEvento(o)}` : ''}`}
            placeholder="Selecciona un evento"
            filter
            className="w-full"
          />
        </div>
        <Button
          label="Descargar reporte en PDF"
          icon="pi pi-file-pdf"
          loading={descargando}
          disabled={!idEvento}
          onClick={descargar}
        />
      </div>
    </section>
  );
}
