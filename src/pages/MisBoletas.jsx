import BoletasView from '../components/BoletasView'

/**
 * Historial de boletas del cliente autenticado (GET /api/v1/boletas devuelve solo las propias).
 */
function MisBoletas() {
  return (
    <div className="mis-boletas py-4">
      <h1 className="h3 fw-bold mb-1">Mis Boletas</h1>
      <p className="text-muted small mb-4">
        Historial de tus compras. Abre el detalle para ver los productos, precios y el total.
      </p>
      <BoletasView titulo="Mis compras" mostrarCliente={false} />
    </div>
  )
}

export default MisBoletas
