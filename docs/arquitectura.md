# Documento de arquitectura — Frontend NAS

Aplicación **React + Vite** que consume la API del backend NAS. Puede ejecutarse como app standalone o **embebida** (microfrontend) dentro del shell ConectaJuntos.

---

## 1. Vista general

```mermaid
flowchart TB
  subgraph shell["Shell ConectaJuntos (.NET) — opcional"]
    CJ_UI[Header / sesión / logout]
  end

  subgraph fe["Frontend NAS (React)"]
    Router[React Router]
    Pages[Dashboard / Admin / Auditoría]
    Svc[Services API axios]
    Router --> Pages
    Pages --> Svc
  end

  subgraph externos
    API[Backend NAS :3000]
    SSO[ConectaJuntos / simulador :3005]
  end

  CJ_UI -.->|iframe o microfront| fe
  fe -->|/api proxy JWT| API
  fe -->|Obtener_DatosSesion| SSO
```

| Aspecto | Decisión |
|---------|----------|
| Framework | React 18 + TypeScript |
| Build | Vite 5 |
| Estilos | Tailwind CSS |
| Routing | react-router-dom v6 |
| HTTP | axios (JWT + refresh automático) |
| Estado sesión | `localStorage` (token, refreshToken, user) |

---

## 2. Estructura del código

```
src/
├── main.tsx, App.tsx       Bootstrap y rutas
├── config/
│   └── appMode.ts          Flag microfrontend (VITE_MICROFRONTEND)
├── pages/
│   ├── Login.tsx           Login manual + auto-SSO
│   ├── Dashboard.tsx       Explorador principal
│   ├── Admin.tsx           Panel administración
│   └── Auditoria.tsx       Logs de archivos
├── components/
│   ├── common/             Header, StorageStats, filtros
│   ├── explorer/           Lista tipo Drive, drag-drop
│   ├── files/              Subida, preview, vigencia
│   ├── folders/            Árbol, breadcrumb, permisos
│   ├── links/              Enlaces compartidos
│   └── admin/              CRUD usuarios/roles/categorías
├── services/
│   ├── http/axios.config.ts   Interceptores JWT/refresh
│   └── api/                   auth, files, folders, links, admin
└── utils/                  Roles, categorías, MIME, vigencia
```

---

## 3. Rutas

Definidas en `src/App.tsx`:

| Ruta | Página | Acceso |
|------|--------|--------|
| `/login` | Login | Público |
| `/` | Dashboard | Privado (`PrivateRoute`) |
| `/admin` | Admin | Privado + rol NAS admin |
| `/auditoria` | Auditoría | Privado + admin |
| `/v/:token` | Vista pública archivo | Público (sin layout NAS) |

`PrivateRoute` comprueba `localStorage.token`; si no existe → redirect `/login`.

---

## 4. Flujos de autenticación

### SSO automático (al abrir `/login`)

```mermaid
sequenceDiagram
  participant U as Usuario
  participant FE as Frontend NAS
  participant CJ as ConectaJuntos
  participant API as Backend NAS

  U->>FE: Abre /login
  FE->>CJ: GET /Workers/Obtener_DatosSesion<br/>Header: X-NAS-SSO-Flag
  CJ-->>FE: { Datos: { coduser: encrypted } }
  FE->>API: POST /api/auth/sync-external-user<br/>{ dniEncrypted } + header flag
  API-->>FE: token, refreshToken, user
  FE->>U: Redirect /
```

### Login manual

- Formulario DNI + contraseña → `POST /api/auth/login`.
- Misma persistencia en `localStorage`.

### Sesión

- axios adjunta `Authorization: Bearer {token}`.
- 401 → intenta `POST /api/auth/refresh`; si falla → logout y `/login`.

---

## 5. Modo microfrontend

Variable: `VITE_MICROFRONTEND=true` → `isMicrofrontendEmbed()` en `config/appMode.ts`.

| Elemento | Standalone | Microfrontend |
|----------|------------|---------------|
| Saludo + nombre en Header | Visible | Oculto |
| Badge de rol | Visible | Oculto |
| Cerrar sesión | Visible | Oculto (lo gestiona ConectaJuntos) |
| Admin / Auditoría | Visible si admin | Igual |

El shell padre provee identidad y cierre de sesión; NAS solo muestra el explorador y acciones del módulo.

---

## 6. Comunicación con backends

### Backend NAS

- **Desarrollo:** Vite proxy `/api` → `VITE_API_URL` (`vite.config.ts`).
- **Producción:** rutas relativas `/api` (reverse proxy o mismo origen).
- Base axios: `baseURL: '/api'`.

### ConectaJuntos / SSO

- URL absoluta: `VITE_CONECTAJUNTOS_URL`.
- No pasa por proxy NAS; fetch directo desde el navegador.
- Header obligatorio: `X-NAS-SSO-Flag` (valor en `VITE_NAS_SSO_FLAG`).

### Enlaces públicos

- `App.tsx` usa `fetch(`${VITE_API_URL}/v/${token}`)` sin JWT.

---

## 7. Módulo Dashboard (núcleo)

`Dashboard.tsx` orquesta:

- `Header` — navegación admin (según rol).
- `StorageStats` — cuota del usuario.
- `DriveExplorerList` — tabla de archivos/carpetas.
- `FileUpload` — subida con categorías NAS asignadas.
- `FolderTree` / `Breadcrumb` — navegación jerárquica.
- Filtros por categoría MIME y modo de exploración.

Permisos de lectura en carpetas ajenas: solo lectura si el propietario no es privado.

---

## 8. Panel Admin

Tabs en `Admin.tsx`:

| Tab | Componente | API |
|-----|------------|-----|
| Usuarios | `UserList` | `/admin/users` |
| Roles | `RoleManagement` | `/admin/roles` |
| Permisos | `PermissionMatrix` | `/admin/permissions` |
| Categorías | `CategoryManagement` | `/admin/categories` |

Solo usuarios con rol NAS admin (COD 1072) ven enlaces en Header.

---

## 9. Variables de entorno

| Variable | Uso |
|----------|-----|
| `VITE_URL` | Host/puerto dev server |
| `VITE_API_URL` | Backend + proxy |
| `VITE_CONECTAJUNTOS_URL` | Portal SSO |
| `VITE_NAS_SSO_FLAG` | Header inter-servicios |
| `VITE_MICROFRONTEND` | Modo embebido |

Archivo local: `frontend/.env`. Plantilla: `env.example`.

---

## 10. Build y despliegue

```powershell
cd frontend
npm install
npm run dev      # desarrollo
npm run build    # salida en dist/
npm run preview  # previsualizar build
```

Build productivo embebido en ConectaJuntos:

```env
VITE_MICROFRONTEND=true
VITE_CONECTAJUNTOS_URL=https://conectajuntos.juntos.gob.pe
VITE_NAS_SSO_FLAG=NAS_SSO_2026
VITE_API_URL=https://nas-api.juntos.gob.pe
```

Servir `dist/` desde el host .NET o CDN; asegurar proxy `/api` hacia el backend NAS.

---

## 11. Documentos relacionados

| Documento | Contenido |
|-----------|-----------|
| [manual-tecnico.md](./manual-tecnico.md) | APIs consumidas, componentes, convenciones |
| `../backend/docs/arquitectura.md` | Arquitectura del API |
| `../microservicio/docs/INTEGRACION-CONECTAJUNTOS-NET.md` | Contrato SSO .NET |
