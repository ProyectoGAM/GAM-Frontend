# API Integration

La gestión de cuentas y dispositivos usa `features/users/services/users.service.ts` y las rutas existentes de autenticación para confirmar contraseña. La vinculación envía `name` y `up_id`, muestra la UP del equipo y conserva el canje web/nativo y selector con PIN. Ver [Gestión de usuarios](user-management.md) para contratos, paginación y pendientes de integración de las pantallas de cuentas/roles.

## 1. Contract-first

El [editor de roles y permisos](roles-and-permissions.md) consume `roles` y
`permisos`, guarda la selección completa con `version`, revisa dependencias y
permite agregar todos los permisos asignables de un módulo al borrador. La
asignación de cuentas usa un único `rol_id` del catálogo. Nombre/descripción y
permisos se guardan por separado; los conflictos conservan el borrador y exigen
comparación explícita antes de volver a guardar.

El [mantenimiento de instalaciones](installation-maintenance.md) consume el
historial, registro, corrección y anulación de `maintenance.yaml`, y el cambio
independiente de estado de instalaciones. Documenta el costo cero y la limitación
de permisos del directorio de responsables.

El [Historial del sistema](audit-history.md) consume resúmenes de `audit/entries`,
detalle bajo demanda de `auditoria/entradas/{id}`, responsables paginados de
`auditoria/responsables` y etiquetas de `reference/options`. El
[contrato integrado de auditoría](audit-api-contract.md) define nombres históricos,
hechos/cambios legibles y disponibilidad actual de correcciones. La UI reutiliza
las confirmaciones de inventario, alimentación y mortandad sin interpretar JSON técnico.

El inicio [Acceso rápido por galpón y planta](quick-access.md) reutiliza los contratos de
instalaciones, lotes, colecciones, mortandad, alimentación, sanidad y elaboración. Postura
registra huevos; los pesos de aves conservan la denominación Pesaje y sus rutas.

El [detalle de postura](flock-collections.md) permite corregir o cancelar una
recolección desde sus endpoints existentes. El [detalle de pesaje diario](flock-weighings-backend-needed.md)
permite borrar ingresos con motivo, versión e idempotencia. No ofrece edición
de ingresos ni borrado de la jornada completa.

La aplicación sanitaria desde el detalle del lote consume `management-plans.yaml`
sin cantidad ni stock. Ver [Sanidad del lote](flock-health.md) para historial,
coincidencia con el calendario del plan, motivo condicional e idempotencia.

Laravel API contracts are authoritative.

La elaboración desde plantas de ración usa el catálogo, cálculo y registro de
`feed-recipes.yaml`; ver [`feed-manufacture.md`](feed-manufacture.md) para el
recorrido, las unidades exactas y la recuperación idempotente de pendientes.

La consulta de raciones y sus mínimos por receta y UP usa ese mismo contrato.
Ver [`feed-stock.md`](feed-stock.md) para filtros, estados, permisos y unidades.

The frontend must not guess undocumented fields, states or error semantics.

Los catálogos globales de vacunas y medicamentos consumen `vaccination.yaml` y
`medication.yaml` con acceso administrativo. Ver [`health-catalogs.md`](health-catalogs.md)
para campos, filtros, proveedores y reintentos idempotentes de sus altas.

El almacenamiento tipado, Sanidad histórica deshabilitada, proveedor interno y regularizaciones
consumen `inventory-storage.yaml`; ver [integración de almacenamiento](inventory-storage-rules.md).

La pantalla de alimentación de lotes consume `flock-feeding.yaml` y
`feed-recipes.yaml`, con consumos diarios y rectificaciones. Ver
[`flock-feeding.md`](flock-feeding.md) para endpoints, unidades, paginación,
selección de recetas por UP y el nombre del responsable pendiente del backend.

Las cards de lotes comparten el resumen de ingreso, estado, agrupación y aves.
El fraccionamiento usa el lote original para limitar los destinos a su UP,
sin filtrar por capacidad; ver [fraccionamiento de lotes](flock-fractionation.md)
para ocupación, versiones, idempotencia y el cambio de capacidad pendiente en backend.
La mortalidad vigente se consulta de forma independiente y paginada; ver
[`flock-cards.md`](flock-cards.md) para carga progresiva y permisos.

El alta de lotes no compara la cantidad inicial de aves con `bird_capacity`:
superar la capacidad del galpón no bloquea la creación, igual que en el backend.
Se mantiene el entero positivo hasta 2147483647 y la selección de un galpón
operativo y vacío de la UP elegida.

El detalle del plan de manejo resalta todas las actividades previstas que
coinciden con el día o semana actuales. Ver
[`management-plan-progress.md`](management-plan-progress.md) para calendario,
solapamientos y distinción entre planificación y ejecución.

## 2. Standard dependency flow

```text
Page / Component
      ↓
Feature Service
      ↓
ApiClient
      ↓
HttpClient
      ↓
Laravel API
```

Pages normally inject feature services, not `ApiClient` directly.

Feature services inject `ApiClient`.

## 3. ApiClient

Canonical location:

```text
src/app/core/api/api-client.ts
```

Purpose:

Provide one generic HTTP abstraction over Angular `HttpClient`.

Responsibilities:

- API base URL
- GET
- POST
- PUT
- PATCH
- DELETE
- headers
- query parameters
- HttpContext
- withCredentials
- URL normalization

It must remain feature-agnostic.

## 4. API options

Recommended generic type:

```ts
export type ApiOptions = {
  params?: Record<string, string | number | boolean | null | undefined>;
  headers?: Record<string, string>;
  context?: HttpContext;
  withCredentials?: boolean;
  baseUrl?: string;
};
```

This keeps feature services independent from manually building `HttpParams`.

## 5. API_CONFIG

Use a configuration InjectionToken.

Recommended location:

```text
src/app/core/config/api.config.ts
```

Concept:

```ts
export interface ApiConfig {
  baseUrl: string;
}

export const API_CONFIG =
  new InjectionToken<ApiConfig>('API_CONFIG');
```

## 6. Environment boundary

The preferred configuration chain is:

```text
environment
    ↓
app.config.ts
    ↓
API_CONFIG
    ↓
ApiClient
```

Feature pages/services should not import:

```text
environment
environment.apiUrl
```

This keeps environment concerns at the composition root.

## 7. Feature service example

```ts
@Injectable({ providedIn: 'root' })
export class ProductionService {
  private readonly api = inject(ApiClient);

  getAll(): Observable<ProductionResponse> {
    return this.api.get<ProductionResponse>('productions');
  }

  getById(id: number): Observable<Production> {
    return this.api.get<Production>(`productions/${id}`);
  }
}
```

Feature services use relative API paths.

## 8. Authentication

ApiClient must remain generic.

Do not:

- store tokens in ApiClient
- add auth business rules to ApiClient
- determine permissions inside ApiClient

Authorization headers belong in an interceptor or auth infrastructure.

## 9. DTOs

DTOs live inside the owning feature's `interfaces/`.

Examples:

```text
interfaces/
  production.ts
  production-request.ts
  production-response.ts
```

Do not create a separate global DTO hierarchy by default.

## 10. Types

Finite aliases and unions belong in the feature's `types/`.

Example:

```text
types/
  production-status.type.ts
  production-filter.type.ts
```

## 11. URLs

Never do this in a page or feature service:

```ts
`${environment.apiUrl}/productions`
```

Instead:

```ts
this.api.get('productions');
```

## 12. Errors

Use interceptors/global mapping for generic transport concerns when useful.

Keep feature-specific error behavior inside the feature service/page.

Preserve backend validation information when needed for forms.

## 13. Pagination

Pagination response shapes are explicitly typed in the feature.

Do not infer pagination only from array size.

## 14. Dates

Use ISO-8601 values from the API.

Avoid locale-dependent parsing.

## 15. Units and money

Contracts must be explicit when unit/currency ambiguity is possible.

Do not derive domain units from visual labels.

## Authentication contract

The configured base path is /api/v1. Browser requests use withCredentials and Laravel Sanctum CSRF; native requests use Bearer for the active PAT, X-Shared-Device-Token for the device and X-GAM-Session for the employee context. The interceptor rejects external origins for secret headers.

Errors preserve the backend problem code. 401 for the employee clears only employee state when the device is still valid; SHARED_DEVICE_UNAUTHORIZED clears the device credential; 419 and 429 remain actionable errors and do not trigger indiscriminate logout.

## Reportes: recorridos de consulta y creación

Las opciones poco evidentes tienen un icono de información con una explicación y ejemplos cotidianos: modo de pesada, origen registrado/estimado, unidad base, mínimo de stock, promedio ponderado, aves representadas, columnas, resúmenes, agrupaciones, período, orden, condiciones de inclusión/exclusión y guardado/exportación. Los modos, las clases de movimiento y las unidades se muestran con nombres en español, conservando los valores originales del contrato HTTP.

La ayuda se abre con hover, foco de teclado o toque; permite mover el puntero al texto para leerlo, y se cierra con Escape, otro toque o una pulsación fuera. Se vincula al botón con `aria-describedby`. Usa popovers nativos para evitar recortes por las tablas/formularios y una presentación en línea cuando esa API no está disponible. Sigue los criterios de contenido [visible al pasar el puntero o enfocar de WAI](https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html). Las ayudas de campos están fuera de las etiquetas de casillas para que abrirlas no cambie la selección.

La verificación incluyó 32 pruebas de reporting, lint y build aprobados. Chrome contra el sistema real comprobó hover, permanencia al mover el puntero al texto, teclado/Escape, consulta Grupal conservando su valor API, ayuda del promedio ponderado sin alterar casillas, mínimo de stock y toque en teléfono claro/oscuro sin desbordamientos ni excepciones JavaScript.

Los temas y los diez tipos de reporte usan iconos de Ionicons coherentes entre la portada, sus subpáginas y el creador. Consulta, guardado, descarga, compartición, edición y navegación combinan icono con texto. Los iconos son decorativos (`aria-hidden`) y no sustituyen los nombres accesibles ni los colores semánticos del sistema.

Se verificó en Chrome el dibujo SVG de los cuatro temas y los diez tipos, la consulta real desde ambos recorridos, el creador y la presentación móvil en claro/oscuro sin desbordamientos. Las 19 pruebas de reporting, lint y build de producción pasaron después de incorporar los iconos.

La entrada `/administracion/reportes/reportes` muestra siete categorías con enlaces directos a sus consultas: producción/lotes, alimentación/cuidados, inventario/salida de huevos, repartos, clientes/cuentas, vehículos y gastos. Distribuye las 23 fuentes del backend y oculta categorías o enlaces no autorizados. Cada tema conserva su subpágina `temas/:topic`, y cada reporte su consulta en `ver/:sourceKey`. La página inicial no ejecuta consultas ni carga archivos o configuraciones.

Las consultas predefinidas muestran fechas y atajos de este mes, mes anterior calendario y todo el historial. Los filtros principales usan selectores con búsqueda; condiciones adicionales, exclusiones y selección múltiple se encuentran en la modal de filtros, con paginación de opciones. Las fuentes de existencias actuales omiten el período. Cambiar entre vistas predefinidas o cada registro conserva el período y los filtros. Excel/PDF exportan el resultado aplicado y se deshabilitan mientras haya cambios pendientes. El total recolectado se obtiene mediante otra agregación del backend con los mismos filtros, sin sumar la página visible ni convertir cantidades a punto flotante. Si falla esa agregación opcional, la tabla sigue disponible y se omite el total.

Este rediseño abarca la portada y la consulta predefinida. El creador personalizado conserva su recorrido y sus diez fuentes anteriores; la apertura de configuraciones guardadas mantiene su interfaz existente.

`guardados` reúne las consultas frecuentes y `archivos` las descargas. Un enlace a un reporte guardado usa `?guardado=:id` y recupera su configuración directamente desde el API, también después de recargar. Se puede editar, guardar cambios, guardar como otro reporte o eliminar con confirmación. Eliminar una configuración no elimina registros de la granja.

`crear` organiza la personalización en cuatro pasos: tema, datos, período y resultado. El usuario elige entre cada registro y totales/promedios; las columnas y los datos de resumen se marcan con casillas. El orden de columnas se puede cambiar y se muestra antes de consultar. Volver entre pasos conserva las elecciones. Los filtros específicos, exclusiones y orden se muestran al solicitarlos. Se rechazan selecciones vacías antes de avanzar; el backend mantiene la validación autoritativa y agrega unidades cuando corresponde.

Cuando la fuente ofrece `production_unit_id`, Reportes utiliza el mismo `AdminUnitContextService` del dashboard. El filtro muestra el nombre de la UP seleccionada, incluso sin hechos registrados para esa fuente, y sólo se cambia desde el selector general. Una UP específica se envía como igualdad por ID numérico; “Todas las UP” elimina esa condición. Antes de la primera consulta se espera a que el dashboard termine de cargar su selección.

Cambiar de UP cancela consultas anteriores, descarta resultados y enlaces visibles del contexto anterior, limpia galpón/lote y vuelve a la primera página. Conserva las columnas, el período aplicado y el tipo de reporte. Si el usuario está editando un paso del creador, permanece allí. Las consultas estándar, los reportes guardados y el borrador de navegación se adaptan a la UP actual; una configuración guardada no impone otra selección. Guardado y exportación usan ese mismo filtro, mientras que los archivos ya generados conservan su instantánea original. Las fuentes sin ese filtro mantienen su contrato; no se inventa una relación con UP. Este comportamiento es contexto de navegación, no una restricción nueva de autorización por unidad.

La sincronización se verificó con 27 pruebas de reporting aprobadas, lint y build. El recorrido real en Chrome comprobó selección previa, unidad sin datos, cambio automático entre El Ombú y Santa Clara, limpieza de galpón/lote, “Todas las UP”, descarga de Excel con la UP aplicada, apertura de un guardado de otra UP y uso del mismo contexto en el creador. Las configuraciones temporales se eliminaron al finalizar.

Al pasar de una consulta al creador, el estado de navegación conserva las elecciones del usuario actual; al cambiar de identidad se descarta ese borrador. No se agregan tokens ni URLs firmadas al estado de navegación. Las configuraciones reutilizables se guardan en el servidor. El creador sigue las recomendaciones de [formularios por pasos de WAI](https://www.w3.org/WAI/tutorials/forms/multi-page/): muestra el progreso, mantiene los datos y enfoca la pregunta del nuevo paso.

Excel/PDF se preparan con el servicio y polling existentes. En el resultado se muestra el archivo solicitado; el historial completo queda en Reportes exportados. La portada destaca Mis reportes guardados y Reportes exportados con accesos grandes, iconos y colores primario/secundario definidos para ambos temas. La compartición informa el vencimiento y que cualquier persona con el enlace puede abrir la instantánea. El cambio de organización conserva ApiClient, Sanctum/CSRF, los permisos por fuente y el wrapper de descarga web/nativa.

“Compartir con un enlace” abre una ventana centrada sobre el reporte, con fondo oscurecido, el enlace temporal y su vencimiento. Copiar enlace escribe al portapapeles; Compartir abre las opciones del dispositivo/navegador. Un botón accesible con icono de portapapeles junto a la URL también copia, sin abrir opciones de compartir. En navegadores sin soporte para compartir, ese botón se deshabilita y se explica cómo copiar y enviar el enlace. Las confirmaciones y los errores aparecen dentro de la ventana. La copia nativa usa el [plugin Clipboard 8.0.1](https://capacitorjs.com/docs/apis/clipboard), encapsulado en `core/native`; Android/iOS requieren sincronizar y reconstruir la aplicación al desplegar este cambio.

El selector ofrece 30 minutos, 1, 6, 12 y 24 horas, 7 días y 30 días, con 30 minutos de inicio. Envía `expires_in` en minutos y muestra el vencimiento real devuelto por el API. Cambiar duración genera otro enlace sin cerrar la ventana; mientras espera, impide copiar/compartir la URL anterior. Si falla, restaura el plazo y el enlace anterior e informa el error. Los enlaces ya enviados conservan su vencimiento. El API prolonga la disponibilidad del archivo y devuelve `file_expires_at` para actualizar el historial. El temporizador de descarte respeta el límite de 32 bits del navegador, reprogramando la espera de enlaces largos.

`ReportShareDialogComponent` utiliza el [diálogo modal nativo](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog), con foco inicial en Copiar enlace, navegación de teclado contenida, cierre con Escape y devolución del foco al botón de origen. Al vencer el enlace, cambiar de identidad o cambiar el contexto del reporte, se descarta la ventana y su URL; cerrar también descarta respuestas pendientes. No se alteran las URLs ni la configuración de entorno.

La validación de esta corrección incluyó 490 pruebas en la suite completa y 35 pruebas de reporting después del ajuste de foco. Chrome contra Docker Compose comprobó la ventana centrada para PDF/Excel, copia al portapapeles, apertura del enlace sin sesión, cierre con botón/Escape y devolución del foco. El portapapeles se probó con la alternativa web; no se automatizó la hoja de compartir del sistema operativo. En teléfono claro/oscuro se verificó la ventana dentro de la pantalla, sin desbordamiento y con cierre por toque.

Tras separar las acciones y añadir las duraciones, pasaron las 496 pruebas del frontend (46 específicas de reporting/descargas), lint, build y la auditoría de dependencias de producción. La sincronización de Android/iOS incorpora Clipboard. El recorrido de Chrome comprobó los siete plazos contra el API real para PDF/Excel, retención del archivo, copia real desde ambos accesos y llamada independiente a compartir mediante una implementación web controlada, además de enlaces sin sesión y teléfono claro/oscuro. No se automatizó la hoja del sistema operativo ni se probó un dispositivo físico.

La verificación local del 12 de octubre de 2026 incluyó una suite completa de 473 pruebas aprobadas; tras los ajustes finales, las 19 pruebas específicas de reporting volvieron a pasar. Chrome contra Docker Compose aprobó el recorrido de consulta, casillas, resumen por galpón, guardado/edición, descarga real de Excel/PDF, enlace firmado sin sesión, biblioteca, archivos, confirmación de eliminación y teléfono en oscuro, sin excepciones JavaScript. Un recorrido adicional en teléfono claro verificó elegir tema/reporte, conservar datos al volver al tema y el atajo “Este mes”. El lint y la compilación de producción se verificaron; continúan los avisos de SCSS/CommonJS, incluyendo el tamaño del estilo de Reportes, por debajo del límite de error configurado.

### Reportes de varios módulos

En `crear/varios-modulos` se eligen consultas de al menos dos módulos, con una sección por fuente. El orden de la selección se conserva en la vista previa y el archivo. Cada sección define sus columnas o indicadores y sus filtros. El período común solo se aplica a fuentes con historial. La unidad productiva se toma del dashboard cuando la fuente ofrece ese filtro.

Las vistas previas reutilizan `POST /api/v1/reportes/{source}/previsualizaciones`. La exportación envía en orden las consultas a `POST /api/v1/exportaciones-reportes/combinadas` con `Idempotency-Key`. Se consulta el estado y se descarga el archivo desde los endpoints de exportaciones existentes. El historial identifica estos archivos como «Reporte de varios módulos». Excel contiene una hoja por sección y PDF reúne todas las secciones en un documento.

## Ficha de clientes y ubicación

La ficha agrupa deuda, saldo a favor y fecha de consulta en un resumen de cuenta,
con navegación por Cuenta corriente, Entregas y Datos y observaciones. Esta última
sección organiza identificación/contacto, ubicación/visita y observaciones.
La ubicación se muestra en un mapa Mapbox de solo lectura cuando las coordenadas
son válidas, centrado en el punto guardado con zoom 16 y gestos cooperativos.
Sin ubicación válida se informa que el punto no está marcado. Se reutiliza la
vista compacta del selector de ubicación, sin búsqueda ni edición de coordenadas.
Los enlaces del historial pueden abrir directamente la ficha (`seccion=profile`)
o la cuenta corriente (`seccion=account`), respetando los permisos vigentes.

Android can prepend a build-time server origin to `/api/v1`; the web continues to use its relative URL. Build instructions and the isolated local proxy are documented in [android-build.md](android-build.md).
