// Simula Overpass (OpenStreetMap) y la web de un negocio para probar el descubrimiento sin salir a Internet.
import http from "node:http";

const PORT = Number(process.env.PORT ?? 3201);
const BASE = `http://127.0.0.1:${PORT}`;

const overpass = {
  elements: [
    { type: "node", id: 990000001, lat: 49.1427, lon: 9.2109,
      tags: { name: "Taquería E2E Prueba", amenity: "restaurant", cuisine: "mexican", website: `${BASE}/sitio`,
        "addr:street": "Prueba-Allee", "addr:housenumber": "5", "addr:postcode": "74072", "addr:city": "Heilbronn" } },
    { type: "node", id: 990000002, lat: 49.15, lon: 9.22,
      tags: { name: "Tienda Descartable E2E", shop: "convenience", description: "productos latinos" } },
  ],
};

const sitio = `<!doctype html><html lang="es"><head><meta name="viewport" content="width=device-width"></head>
<body><h1>Bienvenidos</h1><p>Comida mexicana. Horario: lunes a viernes.</p><a href="tel:+4971310000">Llámanos</a></body></html>`;

http.createServer((req, res) => {
  if (req.url === "/api/interpreter" && req.method === "POST") {
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(overpass));
  } else if (req.url === "/robots.txt") {
    res.writeHead(200, { "content-type": "text/plain" }).end("User-agent: *\nAllow: /\n");
  } else if (req.url === "/sitio") {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(sitio);
  } else if (req.url === "/") {
    res.writeHead(200).end("ok");
  } else {
    res.writeHead(404).end();
  }
}).listen(PORT, "127.0.0.1");
