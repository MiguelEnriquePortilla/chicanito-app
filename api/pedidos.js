// Función serverless de Vercel: lista los pedidos guardados, para el dashboard
// interno. Protegida por un token compartido (DASHBOARD_TOKEN) que nunca vive
// en el código público — sin el ?key= correcto, no regresa nada.
const { neon } = require('@neondatabase/serverless');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  const token = process.env.DASHBOARD_TOKEN;
  const provided = req.query ? req.query.key : undefined;

  if (!token || provided !== token) {
    res.status(401).json({ error: 'No autorizado' });
    return;
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    res.status(503).json({ error: 'Pedidos no disponibles' });
    return;
  }

  try {
    const sql = neon(databaseUrl);
    await sql`
      CREATE TABLE IF NOT EXISTS pedidos (
        id SERIAL PRIMARY KEY,
        creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
        cliente_nombre TEXT,
        cliente_telefono TEXT,
        metodo_entrega TEXT,
        ubicacion TEXT,
        notas TEXT,
        metodo_pago TEXT,
        subtotal NUMERIC,
        envio NUMERIC,
        total NUMERIC,
        items JSONB,
        estado TEXT DEFAULT 'pendiente'
      )
    `;
    await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS estado TEXT DEFAULT 'pendiente'`;
    // Mismo corte para la tabla y las ventas, incluso si hay más de 200 pedidos hoy.
    const [result] = await sql`
      WITH hoy AS (
        SELECT
          count(*) FILTER (WHERE estado = 'entregado')::int AS entregados,
          COALESCE(sum(total) FILTER (WHERE estado = 'entregado'), 0) AS ventas,
          count(*) FILTER (WHERE COALESCE(estado, 'pendiente') = 'pendiente')::int AS pendientes,
          count(*) FILTER (WHERE estado = 'cancelado')::int AS cancelados
        FROM pedidos
        WHERE creado_en >= date_trunc('day', now(), 'America/Mexico_City')
          AND creado_en < date_trunc('day', now(), 'America/Mexico_City') + interval '24 hours'
      ), recientes AS (
        SELECT * FROM pedidos ORDER BY creado_en DESC, id DESC LIMIT 200
      )
      SELECT row_to_json(hoy) AS resumen,
        COALESCE((SELECT json_agg(r ORDER BY creado_en DESC, id DESC) FROM recientes r), '[]') AS pedidos
      FROM hoy
    `;
    res.status(200).json(result);
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
};
