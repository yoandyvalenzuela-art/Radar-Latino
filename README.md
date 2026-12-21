# RADAR LATINO

El escaparate digital de los pequeños negocios latinos en Alemania. Web en español y alemán, hecha con Next.js, Supabase (PostgreSQL) y Tailwind CSS.

Estado: **etapas 1 a 4** terminadas (web pública, fichas, panel de administración completo y descubrimiento automático de negocios). La propuesta de arquitectura completa está en el documento del proyecto.

## Qué funciona ya

- Portada en `/es` y `/de`; la raíz `/` elige idioma según el navegador.
- Buscador por ciudad, código postal (zona por las 3 primeras cifras), categoría y texto. Solo muestra negocios **publicados**.
- 20 categorías en los dos idiomas.
- "Añadir negocio" y "Reclamar ficha": guardan la solicitud en la base de datos (estado `new`) y avisan por email al administrador si Resend está configurado. Tienen protección básica contra robots.
- Impressum (datos por variables de entorno) y política de privacidad en los dos idiomas.
- Las secciones con negocios ("Recién descubiertos") se ocultan mientras no haya negocios publicados. No hay datos inventados.
- **Ficha de cada negocio** (`/es/negocio/<slug>`): fotos, descripción, "Conoce este negocio", productos, promociones vigentes, horario, idiomas, mapa de OpenStreetMap, botones de WhatsApp, llamada, web, tienda, reservas y cómo llegar, y formulario de contacto (consulta, presupuesto o reserva) que llega al email del negocio.
- **Subcategorías** (50) en los dos idiomas, para afinar la búsqueda.
- **Corregir o retirar una ficha** (`/es/solicitud-datos`): crea una solicitud RGPD con plazo de 30 días y avisa al administrador.
- **Estadísticas sin cookies:** visitas por ficha y día (`page_views`) y clics por tipo (`leads`). No se guarda IP ni navegador. Los clics pasan por `/api/ir`, que solo redirige a canales guardados en la base de datos.
- **Panel de administración** (`/admin`): acceso con email y contraseña; lista de negocios, propuestas, reclamaciones y solicitudes RGPD; alta y edición de fichas con categorías, horario, textos ES/DE, coordenadas, fotos y **fuente obligatoria** de los datos. Una ficha solo se publica con categoría, ciudad y fuente.
- **Panel completo (etapa 3):** promociones por ficha, precios de los planes PRO y PLUS (`/admin/planes`), estadísticas de visitas, clics y mensajes por negocio con descarga CSV (`/admin/estadisticas`) y aviso de **posibles duplicados** (mismo teléfono o WhatsApp, misma web, o nombre parecido a menos de 150 m) al crear o editar una ficha.
- **Descubrimiento automático (etapa 4):** ver la sección siguiente.

## Descubrimiento automático

Busca negocios en **fuentes públicas** y los deja en una **cola de revisión** (`/admin/descubrimiento`). Nada se publica solo: el administrador crea la ficha (con los datos ya rellenados) o descarta el candidato.

1. **OpenStreetMap (gratis):** consulta la API Overpass alrededor de cada ciudad activa (radio 12 km) buscando lugares con cocina latinoamericana o que se describen a sí mismos como latinos. Datos con licencia ODbL: la fuente queda guardada en cada candidato y en la ficha ("© OpenStreetMap contributors").
2. **Web del negocio:** si el candidato tiene web, se revisa solo la página de inicio, respetando `robots.txt`, con un límite de 1 MB y 8 s. Se comprueba: HTTPS, apta para móvil, horario, teléfono, redes sociales, tienda o reservas, si está actualizada y si está en español.
3. **Nivel de visibilidad 1–4:** puntuación de 0 a 10 con criterios objetivos de presencia digital (no mide calidad). 0–2 → nivel 1, 3–4 → nivel 2, 5–7 → nivel 3, 8–10 → nivel 4. La cola muestra primero los niveles 1 y 2. Los pesos están en la tabla `settings` (`visibility_weights`).
4. **Señales:** solo lo que el negocio dice de sí mismo (tipo de cocina, descripción, idioma y texto de su web). El nombre comercial cuenta como "pista débil". **Nunca** se usa el nombre o apellido de una persona.
5. **Duplicados:** cada candidato se compara con las fichas existentes y la cola avisa si parece repetido. Repetir una búsqueda no crea candidatos nuevos.

**Cuándo se ejecuta:** cada día a las 4:00 UTC (`vercel.json`), una ciudad por vez (la que lleva más tiempo sin revisar), así cada ciudad activa se revisa una vez por semana. También con el botón *Buscar en OpenStreetMap* del panel. La misma tarea borra los datos personales de los mensajes de contacto de más de 90 días. Si hay candidatos nuevos o un error, avisa por email al administrador.

**Configurar:** pon un `CRON_SECRET` largo y aleatorio en Vercel. Para probarlo a mano:
```bash
curl -H "Authorization: Bearer $CRON_SECRET" "https://TU-DOMINIO/api/cron/descubrimiento?ciudad=stuttgart"
```

**Google Places (opcional, apagado):** solo pide identificadores de lugar (`X-Goog-FieldMask: places.id`). Google factura esa llamada como *Text Search Essentials (IDs Only)*, que en su lista de precios figura sin coste. Aun así necesita una cuenta de Google Cloud con facturación activada. Las condiciones de Google solo permiten guardar el identificador, así que los datos de la ficha se verifican en la web del negocio o con el dueño. Para activarlo: crea una clave de API restringida a *Places API (New)*, ponla en `GOOGLE_MAPS_API_KEY`, pon un tope de cuota en Google Cloud y marca *Activar Google Places* en el panel (con un máximo de llamadas al mes). **Revisa la lista de precios de Google antes de activarlo**, porque puede cambiar.

**Antes de publicar un negocio descubierto:** compruébalo (web, llamada o visita). Al publicar datos que no te ha dado el propio negocio, el RGPD (art. 14) obliga a informarle: avísale de que tiene una ficha y de cómo corregirla o retirarla (`/solicitud-datos`). No le envíes publicidad por email sin su permiso (UWG § 7): el primer contacto debe ser informativo.

## Requisitos

- Node.js 22 o superior
- Docker (solo para la base de datos local)
- Cuentas a nombre del propietario: GitHub, Supabase, Vercel (o Cloudflare) y Resend. Stripe llega en la etapa 6.

## Instalar y ejecutar en local

```bash
npm install
npm run db:start            # arranca Supabase local en Docker y aplica las migraciones
npx supabase status -o env  # muestra URL y claves locales
cp .env.example .env.local  # y copia ahí API_URL, PUBLISHABLE_KEY y SECRET_KEY
npm run dev                 # http://localhost:3000
```

Para parar la base de datos: `npm run db:stop`. Para borrarla y recrearla desde las migraciones: `npm run db:reset`.

## Pruebas

```bash
npm test                     # pruebas unitarias (validación, descubrimiento, robots.txt, visibilidad, Google)
set -a; . ./.env.local; set +a
npm run test:db              # seguridad de la base de datos y duplicados (necesita db:start)
npm run build
PW_CHANNEL=chrome npm run test:e2e   # navegador real, escritorio y móvil (o: npx playwright install chromium)
# Las pruebas de descubrimiento usan un servidor local (tests/e2e/fixtures) que simula OpenStreetMap y la web de un negocio.
npm run lint && npm run typecheck
```

## Publicar (producción)

1. **Supabase:** crea un proyecto en la región `eu-central-1` (Fráncfort). Enlázalo y sube las migraciones:
   ```bash
   npx supabase login
   npx supabase link --project-ref TU_PROJECT_REF
   npm run db:push
   ```
2. **Vercel:** importa el repositorio de GitHub. En *Settings > Environment Variables* añade las variables de `.env.example` con los valores de producción (URL y claves de Supabase: *Project Settings > API Keys*). El plan Hobby de Vercel no permite uso comercial: al lanzar, pasa a Pro (o usa Cloudflare).
3. **Dominio:** añádelo en Vercel (*Settings > Domains*) y apunta los DNS como indique Vercel. Pon la URL final en `SITE_URL`.
4. **Impressum:** rellena `IMPRESSUM_NAME`, `IMPRESSUM_STREET`, `IMPRESSUM_CITY`, `IMPRESSUM_EMAIL` (y `IMPRESSUM_PHONE` si quieres). Sin ellos la página muestra un aviso. **No lances sin Impressum.**
5. **Avisos por email:** crea una clave en Resend, verifica el dominio y rellena `RESEND_API_KEY`, `EMAIL_FROM` y `ADMIN_EMAIL`.
6. **Descubrimiento:** añade `CRON_SECRET` (y `SUPABASE_SECRET_KEY`, que la tarea necesita). Vercel lee `vercel.json` y programa la tarea diaria.

## Primer administrador

1. En Supabase: *Authentication > Users > Add user* con tu email y una contraseña larga (marca "Auto Confirm User").
2. En *SQL Editor*:
   ```sql
   update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'tu-correo@ejemplo.com');
   ```
3. Entra en `https://tu-dominio/admin`.

En Supabase, desactiva el registro público (*Authentication > Sign In / Providers > Allow new users to sign up*) hasta que llegue el panel de propietarios (etapa 5).

## Dar de alta un negocio

En `/admin` > *Nuevo negocio*. Reglas: solo negocios reales; datos que el propio negocio ha publicado o te ha dado; indica siempre la fuente; no deduzcas el origen de nadie por su nombre. Las coordenadas se copian de openstreetmap.org (clic derecho > *Mostrar dirección*). Las fotos solo con permiso del negocio. Desde una propuesta recibida, usa *Crear ficha desde esta propuesta*; desde un candidato del descubrimiento, *Crear ficha*.

## Copias de seguridad

- **Automáticas:** el plan Pro de Supabase guarda copias diarias durante 7 días (*Database > Backups*). El plan Free no las incluye.
- **Manual (recomendada cada semana y antes de cada cambio grande):**
  ```bash
  npx supabase db dump --linked -f backups/esquema-$(date +%F).sql
  npx supabase db dump --linked --data-only -f backups/datos-$(date +%F).sql
  ```
  Guarda esos archivos fuera del repositorio (no los subas a GitHub: contienen datos personales).
- **Restaurar:** en un proyecto vacío, aplica primero el esquema y luego los datos con `psql "$DB_URL" -f archivo.sql`.
- Las fotos (Supabase Storage, a partir de la etapa 5) se copian aparte desde el panel de Supabase o con su API.

## Mantenimiento

- **Cambios en la base de datos:** siempre con una migración nueva (`npx supabase migration new nombre`), probada en local con `npm run db:reset` y luego `npm run db:push`. Nunca edites a mano tablas de producción sin dejar migración.
- **Dependencias:** una vez al mes, `npm outdated`, actualiza, y ejecuta todas las pruebas antes de publicar.
- **Plazos RGPD:** el panel muestra arriba las solicitudes pendientes con su fecha límite (30 días).
- **Mensajes de contacto:** se guardan 90 días. La tarea diaria de descubrimiento los borra sola; si no está configurada, ejecuta una vez al mes en el *SQL Editor*: `select public.purge_old_lead_payloads();`
- **Emails:** sin `RESEND_API_KEY`, en producción el formulario de contacto de las fichas muestra un error en vez de fingir que envió el mensaje. `RADAR_LATINO_EMAIL_REQUIRED=false` solo existe para las pruebas automáticas.
- **Traducciones:** los textos están en `src/i18n/dictionaries/es.json` y `de.json`. Para añadir un idioma: crea el archivo, añádelo en `src/i18n/config.ts` y `src/i18n/dictionaries.ts`.
- **Precios de los planes:** se cambian en `/admin/planes`. Todavía no se cobra nada (Stripe llega en la etapa 6).
- **Descubrimiento:** revisa en `/admin/descubrimiento` las *Últimas ejecuciones*; si una falla varias veces, el servidor Overpass puede estar saturado (prueba otro en `OVERPASS_ENDPOINT`, p. ej. `https://overpass.kumi.systems/api/interpreter`).

## Estructura

```
src/app/[lang]/        páginas públicas (portada, buscar, categorias, negocio/[slug], anadir-negocio, reclamar-ficha, solicitud-datos, impressum, privacidad)
src/app/admin/         panel de administración
src/app/api/ir/        registro de clics y redirección a WhatsApp, teléfono, web…
src/app/api/cron/      tarea programada de descubrimiento y limpieza
src/lib/discovery/     OpenStreetMap, revisión de webs, nivel de visibilidad, Google Places (solo identificadores)
src/components/        cabecera, pie, buscador, formularios, logotipo
src/i18n/              idiomas y textos
src/lib/               acceso a datos, validación, acciones de formulario, avisos por email
src/proxy.ts           redirección de / al idioma del navegador
supabase/migrations/   esquema de base de datos, seguridad por filas y datos de referencia
tests/                 pruebas unitarias, de base de datos y de navegador
```

## Costes

Desarrollo: unos 1 €/mes (dominio). Lanzamiento: unos 30–50 €/mes (Supabase Pro 25 $, Vercel Pro 20 $ o Cloudflare 5 $). Ninguna API de pago se usa en las etapas 1 a 4: OpenStreetMap es gratis y Google Places está apagado (y en modo sin coste si se activa). Los mapas usan las teselas gratuitas de OpenStreetMap (con atribución); si el tráfico crece mucho habrá que pasar a un proveedor de teselas.
