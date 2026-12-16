# Lambda catalogos (Poseidon)

API HTTP de **consulta de catálogos globales**: municipios (DANE) y catálogos del RNDC. Función
`poseidon-catalogos-prod`, handler `index.handler`, detrás de la API existente `poseidon-api-prod` con el autorizador
JWT de Cognito. **Autocontenida**. **Solo lectura**: no publica en SQS ni modifica datos.

## Endpoints
| Método y ruta | Rol | Notas |
|---|---|---|
| `GET /v1/catalogos/municipios` | consulta | filtros `q` (nombre, mín. 2) y `departamento` (mín. 2); orden por código |
| `GET /v1/catalogos/{categoria}` | consulta | filtro `q` (alias o descripción); 404 si la categoría no existe; orden por alias |

`pageSize` y `pageNumber` son obligatorios. Categorías: `naturaleza_carga`, `empaque`, `unidad_medida`,
`responsable_pago`, `tipo_cumplido`, `configuracion_vehiculo`, `carroceria`, `combustible`, `categoria_licencia`,
`tipo_operacion`, `tipo_id`, `marca`, `linea`, `color`, `producto`, `motivo_suspension`.
Contrato completo en `swagger.yaml` (OpenAPI 3.0.3).

## IMPORTANTE: esta lambda no carga los catálogos
Solo los **lee**. Las tablas `catalogo_municipio` y `catalogo_rndc` son globales y de solo lectura para la aplicación
(`poseidon_app` no puede insertar); se cargan con el rol dueño de la BD mediante un procedimiento aparte que **no viene
en la entrega**. Mientras no se carguen, los listados responden `200` con lista vacía, y las lambdas que validan
contra el catálogo (`terceros` con `municipio`; `conductores` con `categoriaLicencia`) responden `400`. Hoy solo
`motivo_suspension` tiene un dato (`O` / `OTRO`).

## Estructura
```
catalogos/
├── template.yaml        SAM: función, rol, logs, integración y 2 rutas en la API EXISTENTE
├── samconfig.toml       parámetros de despliegue
├── swagger.yaml         CONTRATO OpenAPI (mantener al día)
├── package.json  tsconfig.json
├── postman/             colección y environment de pruebas
└── src/
    ├── handler/         index.ts (entrada) y controller.ts (RUTAS)
    ├── core/            consultas/service.ts (ConsultaService, categorías y filtros), shared/
    ├── db/  aws/  api/shared/
```

## Despliegue
Requisitos: Node >= 20, **SAM CLI >= 1.175** (`nodejs22.x`), permisos de CloudFormation, Lambda, IAM, API Gateway,
Logs y S3.
```bash
cd lambdas-fuentes/catalogos
npm install
sam validate --lint
sam build          # compila src/ con esbuild en cada despliegue
sam deploy         # muestra el changeset y pide confirmación
```
No necesita cola SQS. La ruta estática `/municipios` tiene prioridad sobre `/{categoria}` en API Gateway.

## Agregar un endpoint
1. Lógica en `src/core/consultas/service.ts`.
2. Ruta en `routes` de `src/handler/controller.ts`.
3. **Agregar la ruta en `template.yaml`** (recurso `AWS::ApiGatewayV2::Route`, explícita por método; no usar `ANY`:
   una ruta `ANY` con JWT atrapa el `OPTIONS` del preflight CORS y responde 401) y revisar el `SourceArn` del permiso.
4. **Actualizar `swagger.yaml`**.
5. `npm run build`, luego `sam build && sam deploy`.

## Probar con Postman
Importar `postman/poseidon-catalogos.postman_collection.json` y `postman/poseidon.postman_environment.json`. El token
(ID token de Cognito) se obtiene con <https://github.com/fernandoaguilar852/toool-token-poseidon>
(`node token.mjs <email> --refresh`); pegar el *refresh token* en la variable `refreshToken` y la colección renueva el
ID token sola. **Los tokens son credenciales: no compartirlos ni subirlos al repositorio.**

## Notas
- **Código recuperado** del source map del bundle entregado. El bundle compilado desde `src/` responde igual que el
  original (29 casos contra la BD real, solo lectura). No venían los archivos de **tipos** (`model.ts`, `schema.ts`):
  `src/db/schema.ts` es un reemplazo mínimo y no hay chequeo con `tsc`.
- Cada lambda lleva su copia de `api/ core/ db/ aws/`; considerar un paquete compartido más adelante.
