// Lógica del dashboard interno: pide los pedidos guardados, muestra un resumen
// del día, y permite marcar cada pedido como pendiente/entregado/cancelado.
// Protegido por ?key= en la URL, validado del lado del servidor (api/pedidos.js).

function formatoMoneda(v) {
  return `$${Number(v).toFixed(2).replace(/\.00$/, '')}`;
}

function formatoFecha(iso) {
  const d = new Date(iso);
  return d.toLocaleString('es-MX', { timeZone: 'America/Mexico_City', dateStyle: 'short', timeStyle: 'short' });
}

function resumenItems(items) {
  if (!Array.isArray(items)) return '';
  return items
    .map((it) => `${it.cantidad}x ${it.nombre}${it.detalleVariantes ? ` (${it.detalleVariantes})` : ''}`)
    .join('; ');
}

const params = new URLSearchParams(window.location.search);
const key = params.get('key') || '';
const subEl = document.getElementById('dash-sub');
const contentEl = document.getElementById('dash-content');
const summaryEl = document.getElementById('dash-summary');
const summaryCountEl = document.getElementById('dash-summary-count');
const summaryTotalEl = document.getElementById('dash-summary-total');
const summaryPendientesEl = document.getElementById('dash-summary-pendientes');

function renderResumenHoy(resumen) {
  summaryCountEl.textContent = resumen.entregados;
  summaryTotalEl.textContent = formatoMoneda(resumen.ventas);
  summaryPendientesEl.textContent = resumen.pendientes;
  document.getElementById('dash-summary-cancelados').textContent = resumen.cancelados;
  summaryEl.style.display = 'flex';
}

async function actualizarEstado(id, estado, selectEl) {
  const anterior = selectEl.querySelector('option[selected]').value;
  const controles = contentEl.querySelectorAll('.dash-estado');
  controles.forEach((sel) => { sel.disabled = true; });
  try {
    const r = await fetch('/api/actualizar-pedido', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, id, estado }),
    });
    if (!r.ok || !(await r.json()).updated) throw Error();
  } catch {
    selectEl.value = anterior;
    subEl.textContent = 'No se pudo confirmar el cambio. Recarga para verificar el estado.';
    summaryEl.style.display = 'none';
    controles.forEach((sel) => { sel.disabled = false; });
    return;
  }
  await cargarPedidos();
}

function renderTabla(pedidos) {
  contentEl.innerHTML = `
    <table class="dash-table">
      <thead>
        <tr>
          <th>Fecha</th>
          <th>Cliente</th>
          <th>Teléfono</th>
          <th>Entrega</th>
          <th>Ubicación / Notas</th>
          <th>Pedido</th>
          <th>Total</th>
          <th>Pago</th>
          <th>Estado</th>
        </tr>
      </thead>
      <tbody>
        ${pedidos
          .map((p) => {
            const estado = p.estado || 'pendiente';
            return `
              <tr>
                <td>${formatoFecha(p.creado_en)}<br><b>${/^CC-[A-F0-9]{12}$/.test(p.folio_web) ? p.folio_web : '#' + Number(p.id)}</b></td>
                <td>${p.cliente_nombre || ''}</td>
                <td>${p.cliente_telefono || ''}</td>
                <td><span class="dash-pill">${p.metodo_entrega === 'recoger' ? 'Recoger en tienda' : 'A domicilio'}</span></td>
                <td>${p.ubicacion || ''}${p.notas ? `<br><em>${p.notas}</em>` : ''}</td>
                <td class="dash-items">${resumenItems(p.items)}</td>
                <td class="dash-total">${formatoMoneda(p.total)}</td>
                <td>${p.metodo_pago || ''}</td>
                <td>
                  <select class="dash-estado estado-${estado}" data-id="${p.id}">
                    <option value="pendiente"${estado === 'pendiente' ? ' selected' : ''}>Pendiente</option>
                    <option value="entregado"${estado === 'entregado' ? ' selected' : ''}>Entregado</option>
                    <option value="cancelado"${estado === 'cancelado' ? ' selected' : ''}>Cancelado</option>
                  </select>
                </td>
              </tr>
            `;
          })
          .join('')}
      </tbody>
    </table>
  `;

  contentEl.querySelectorAll('.dash-estado').forEach((sel) => {
    sel.addEventListener('change', () => actualizarEstado(sel.dataset.id, sel.value, sel));
  });
}

function cargarPedidos() {
  return fetch(`/api/pedidos?key=${encodeURIComponent(key)}`)
    .then((r) => {
      if (r.status === 401) throw new Error('denied');
      if (!r.ok) throw Error('unavailable');
      return r.json();
    })
    .then((data) => {
      const pedidos = data.pedidos || [];
      subEl.textContent = 'Ventas de pedidos creados hoy y marcados como entregados · Hora de Ciudad de México · Últimos ' + pedidos.length + ' pedidos';
      renderResumenHoy(data.resumen);

      if (pedidos.length === 0) {
        contentEl.innerHTML = '<p class="dash-empty">Todavía no hay pedidos guardados.</p>';
        return;
      }

      renderTabla(pedidos);
    })
    .catch((err) => {
      subEl.textContent = '';
      summaryEl.style.display = 'none';
      contentEl.textContent = err.message === 'denied' ? 'Acceso denegado. Verifica el enlace.' : 'No se pudieron consultar los pedidos. Recarga la página.';
    });
}

cargarPedidos();
