# VECINO

El escaparate digital de los pequeños negocios latinos en Alemania. Web en español y alemán, hecha con Next.js, Supabase (PostgreSQL) y Tailwind CSS.

Estado: **etapa 1** (identidad, portada, buscador, categorías, formularios de alta y reclamación, páginas legales). La propuesta de arquitectura completa está en el documento del proyecto.

## Qué funciona ya

- Portada en `/es` y `/de`; la raíz `/` elige idioma según el navegador.
- Buscador por ciudad, código postal (zona por las 3 primeras cifras), categoría y texto. Solo muestra negocios **publicados**.
- 20 categorías en los dos idiomas.
- "Añadir negocio" y "Reclamar ficha": guardan la solicitud en la base de datos (estado `new`) y avisan por email al administrador si Resend está configurado. Tienen protección básica contra robots.
- Impressum (datos por variables de entorno) y política de privacidad en los dos idiomas.
- Las secciones con negocios ("Recién descubiertos") se ocultan mientras no haya negocios publicados. No hay datos inventados.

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
npm test                     # pruebas unitarias (validación, idioma, búsqueda por ubicación)
set -a; . ./.env.local; set +a
npm run test:db              # reglas de seguridad de la base de datos (necesita db:start)
npm run build
PW_CHANNEL=chrome npm run test:e2e   # navegador real, escritorio y móvil (o: npx playwright install chromium)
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

## Primer administrador

Hasta que llegue el panel (etapa 3), las solicitudes se revisan en Supabase (*Table Editor*): `business_submissions` (altas propuestas) y `claims` (reclamaciones). Para convertir tu usuario en administrador, después de registrarte:

```sql
update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'tu-correo@ejemplo.com');
```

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
- **Plazos RGPD:** revisa cada semana las solicitudes pendientes; las de rectificación o borrado tienen 30 días (`data_requests.due_at`).
- **Traducciones:** los textos están en `src/i18n/dictionaries/es.json` y `de.json`. Para añadir un idioma: crea el archivo, añádelo en `src/i18n/config.ts` y `src/i18n/dictionaries.ts`.
- **Precios de los planes:** tabla `plans` (en céntimos). Se podrán cambiar desde el panel en la etapa 3.

## Estructura

```
src/app/[lang]/        páginas (portada, buscar, categorias, anadir-negocio, reclamar-ficha, impressum, privacidad)
src/components/        cabecera, pie, buscador, formularios, logotipo
src/i18n/              idiomas y textos
src/lib/               acceso a datos, validación, acciones de formulario, avisos por email
src/proxy.ts           redirección de / al idioma del navegador
supabase/migrations/   esquema de base de datos, seguridad por filas y datos de referencia
tests/                 pruebas unitarias, de base de datos y de navegador
```

## Costes

Desarrollo: unos 1 €/mes (dominio). Lanzamiento: unos 30–50 €/mes (Supabase Pro 25 $, Vercel Pro 20 $ o Cloudflare 5 $). Ninguna API de pago se usa en la etapa 1.
