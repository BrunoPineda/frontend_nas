# Manual técnico — Frontend NAS

Guía de referencia para desarrolladores del cliente React del módulo de almacenamiento.

---

## 1. Requisitos y arranque

| Requisito | Versión |
|-----------|---------|
| Node.js | 20 LTS recomendado |
| npm | 9+ |

```powershell
cd frontend
npm install
npm run dev      # http://localhost:5173 (o VITE_URL)
npm run build
npm run preview
```

Copiar variables desde `env.example` o usar `frontend/.env`.

---

## 2. Variables de entorno (`VITE_*`)

Solo las prefijadas con `VITE_` se exponen al código (`import.meta.env`).

```env
VITE_URL=http://localhost:5173
VITE_API_URL=http://localhost:3000
VITE_CONECTAJUNTOS_URL=http://localhost:3005
VITE_NAS_SSO_FLAG=NAS_SSO_2026
VITE_MICROFRONTEND=true
```

| Variable | Obligatoria | Descripción |
|----------|-------------|-------------|
| `VITE_API_URL` | Sí (prod) | Backend NAS; proxy en dev |
| `VITE_CONECTAJUNTOS_URL` | SSO | URL base ConectaJuntos o simulador |
| `VITE_NAS_SSO_FLAG` | SSO | Header `X-NAS-SSO-Flag`; igual que backend |
| `VITE_MICROFRONTEND` | No | `true` oculta chrome de sesión propio |
| `VITE_URL` | No | Puerto del dev server Vite |

Tras cambiar `.env`, **reiniciar** `npm run dev`.

---

## 3. Proxy de desarrollo

`vite.config.ts`:

```ts
proxy: {
  '/api': { target: VITE_API_URL, changeOrigin: true }
}
```

Las llamadas axios a `/api/...` se redirigen al backend sin CORS en local.

Excepción: vista pública `/v/:token` usa `fetch` directo a `VITE_API_URL`.

---

## 4. Capa HTTP — `services/http/axios.config.ts`

- `baseURL: '/api'`.
- Request interceptor: añade `Authorization: Bearer {token}`.
- Response interceptor: en 401 intenta refresh con `refreshToken`; si falla, limpia sesión y redirige a `/login`.

---

## 5. Servicios API

### `auth.api.ts`

| Función | Endpoint | Notas |
|---------|----------|-------|
| `login` | POST `/auth/login` | `{ documento, password }` |
| `syncExternalUser` | POST `/auth/sync-external-user` | `dniEncrypted` en body; `ssoFlag` solo en header |
| `refreshSession` | POST `/auth/refresh` | Renueva tokens |
| `logout` | — | Limpia `localStorage` |
| `fetchMyPermissions` | GET `/auth/my-permissions` | Permisos del usuario |

### `files.api.ts`

Listado, subida (FormData), descarga blob, mover, vigencia, eliminar, resumen de almacenamiento.

### `folders.api.ts`

CRUD carpetas, compartidas, política de subida.

### `links.api.ts`

Crear enlace, listar propios, revocar.

### `admin.api.ts`

Usuarios, roles, categorías, matriz permisos, auditoría y export XLSX.

---

## 6. Páginas

### `Login.tsx`

1. Al montar: intenta SSO (`tryAutoLogin`) con timeout 3s.
2. Si no hay sesión ConectaJuntos → muestra formulario manual.
3. SSO exitoso: guarda tokens y navega a `/`.

Constantes locales:

```ts
CONECTAJUNTOS_URL = import.meta.env.VITE_CONECTAJUNTOS_URL
NAS_SSO_FLAG = import.meta.env.VITE_NAS_SSO_FLAG
```

### `Dashboard.tsx`

Estado principal del explorador: carpeta actual, archivos, modales de subida/preview, filtros MIME, modo solo lectura en carpetas ajenas.

### `Admin.tsx` / `Auditoria.tsx`

Paneles restringidos a admin NAS. En microfrontend, sin botón logout propio.

---

## 7. Componentes clave

| Componente | Ruta | Función |
|------------|------|---------|
| `Header` | `components/common/Header.tsx` | Nav admin, saludo (condicional microfront) |
| `DriveExplorerList` | `components/explorer/` | Tabla ordenable, acciones por fila |
| `FileUpload` | `components/files/FileUpload.tsx` | Subida con categorías del usuario |
| `FileList` | `components/files/FileList.tsx` | Vista alternativa / lógica listado |
| `StorageStats` | `components/common/StorageStats.tsx` | Barra de uso de disco |
| `RoleCategoryMatrix` | `components/admin/` | Matriz rol × categoría |

---

## 8. Utilidades

| Archivo | Uso |
|---------|-----|
| `utils/roleDisplay.ts` | `isNasAdminUser()`, etiqueta rol en UI |
| `utils/fileCategories.ts` | Categorías NAS desde ruta física |
| `utils/sessionUserCategories.ts` | Categorías del usuario en sesión |
| `utils/mimeCategory.ts` | Filtro por tipo MIME en dashboard |
| `config/appMode.ts` | `isMicrofrontendEmbed()` |

---

## 9. Sesión en `localStorage`

| Clave | Contenido |
|-------|-----------|
| `token` | JWT access |
| `refreshToken` | JWT refresh |
| `user` | JSON: id, nombre, email, rol, rolDisplay, categorias |

El objeto `user` se usa en Header, permisos de UI y filtros de categoría en subida.

---

## 10. Roles en UI

- Admin NAS: COD **1072** (`isNasAdminUser`).
- Enlaces Admin y Auditoría solo visibles para admin.
- `rolDisplay` muestra texto legible (ej. `1076 — 00 UTI - NAS`); `rol` es valor técnico JWT (`ADMIN`, `NAS_UTI`).

---

## 11. Modo microfrontend

Activar en build del host ConectaJuntos:

```env
VITE_MICROFRONTEND=true
```

Comportamiento (`isMicrofrontendEmbed()`):

- Oculta bloque saludo + nombre + badge en `Header`.
- Oculta botón cerrar sesión en Header, Admin y Auditoría.
- Mantiene Administración, Auditoría y explorador de archivos.

Integración típica: iframe o module federation en shell .NET; el SSO lo resuelve ConectaJuntos antes de cargar NAS.

---

## 12. Estilos y UI

- **Tailwind** + clases custom en `index.css` (`btn-primary`, `card`, colores `cj-*`).
- Toasts: `react-hot-toast`.
- Confirmaciones: `sweetalert2`.
- Iconos: SVG inline en componentes.

---

## 13. Checklist desarrollo local

- [ ] Backend en `:3000` con BDJUNTOS configurado.
- [ ] `frontend/.env` con API y SSO.
- [ ] Microservicio en `:3005` si se prueba SSO.
- [ ] `VITE_MICROFRONTEND=false` para ver header completo en dev.
- [ ] Usuario con rol NAS en BDJUNTOS para entrar.

---

## 14. Referencias

- [arquitectura.md](./arquitectura.md)
- `../backend/docs/manual-tecnico.md`
- `../microservicio/docs/INTEGRACION-CONECTAJUNTOS-NET.md`
