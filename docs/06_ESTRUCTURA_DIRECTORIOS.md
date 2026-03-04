# 🏛️ **Estructura de Directorios Completa - Atlas CLIOPE V2**

> Documento 6 de 12 — Extraído de `ARQUITECTURA_INFRAESTRUCTURA.md`

---

## **Árbol del Proyecto**

```
cliope-v2/
├── prisma/
│   ├── schema.prisma                    # Schema de BD
│   ├── migrations/                      # Migraciones SQL
│   └── seed.ts                          # Datos iniciales
│
├── src/
│   ├── main.ts                          # Entry point
│   ├── app.module.ts                    # Root module
│   │
│   ├── modules/
│   │   ├── auth/                        # 🔐 Autenticación
│   │   │   ├── auth.controller.ts      # POST /api/auth/login
│   │   │   ├── auth.service.ts         # JWT + bcrypt
│   │   │   ├── auth.guard.ts           # Protección de rutas
│   │   │   └── dto/
│   │   │       ├── login.dto.ts
│   │   │       └── register.dto.ts
│   │   │
│   │   ├── layers/                      # 🗺️ Gestión de capas
│   │   │   ├── layers.controller.ts    # CRUD API
│   │   │   ├── layers.service.ts
│   │   │   └── dto/
│   │   │       ├── create-layer.dto.ts
│   │   │       └── filter-layer.dto.ts
│   │   │
│   │   ├── upload/                      # 📤 Upload Excel/CSV
│   │   │   ├── upload.controller.ts    # POST /api/upload
│   │   │   ├── upload.service.ts
│   │   │   └── processors/
│   │   │       ├── excel.processor.ts  # XLSX → GeoJSON
│   │   │       ├── csv.processor.ts    # CSV → GeoJSON
│   │   │       └── geojson.validator.ts
│   │   │
│   │   ├── maps/                        # 💾 Mapas guardados
│   │   │   ├── maps.controller.ts      # CRUD de SavedMap
│   │   │   ├── maps.service.ts
│   │   │   └── dto/
│   │   │       └── save-map.dto.ts
│   │   │
│   │   ├── export/                      # 📥 Descargas
│   │   │   ├── export.controller.ts    # GET /api/export/:id
│   │   │   ├── export.service.ts
│   │   │   └── generators/
│   │   │       ├── png.generator.ts    # Puppeteer screenshot
│   │   │       └── pdf.generator.ts    # jsPDF
│   │   │
│   │   └── frontend/                    # 🎨 Sirve React
│   │       ├── frontend.controller.ts  # GET /*
│   │       └── frontend.module.ts
│   │
│   ├── common/                          # 🔧 Compartido
│   │   ├── guards/
│   │   │   ├── jwt-auth.guard.ts
│   │   │   └── roles.guard.ts
│   │   ├── decorators/
│   │   │   ├── current-user.decorator.ts
│   │   │   └── roles.decorator.ts
│   │   ├── interceptors/
│   │   │   └── logging.interceptor.ts
│   │   └── filters/
│   │       └── http-exception.filter.ts
│   │
│   └── config/
│       ├── app.config.ts               # Variables de entorno
│       └── constants.ts
│
├── frontend/                            # ⚛️ React App
│   ├── src/
│   │   ├── components/
│   │   │   ├── Map/
│   │   │   │   ├── MapContainer.tsx
│   │   │   │   ├── LayerPanel.tsx
│   │   │   │   ├── FilterPanel.tsx    # Del manual
│   │   │   │   └── LabelPanel.tsx     # Del manual
│   │   │   │
│   │   │   ├── Admin/
│   │   │   │   ├── AdminDashboard.tsx
│   │   │   │   ├── LayerUploader.tsx
│   │   │   │   └── LayerManager.tsx
│   │   │   │
│   │   │   ├── User/
│   │   │   │   ├── SavedMaps.tsx
│   │   │   │   ├── MapCard.tsx
│   │   │   │   └── SaveMapDialog.tsx
│   │   │   │
│   │   │   └── Auth/
│   │   │       ├── LoginForm.tsx
│   │   │       └── RegisterForm.tsx
│   │   │
│   │   ├── hooks/
│   │   │   ├── useMap.ts
│   │   │   ├── useLayers.ts
│   │   │   ├── useFilters.ts          # Del manual
│   │   │   ├── useLabels.ts           # Del manual
│   │   │   └── useAuth.ts
│   │   │
│   │   ├── services/
│   │   │   ├── api.service.ts
│   │   │   ├── auth.service.ts
│   │   │   ├── layer.service.ts
│   │   │   └── map.service.ts
│   │   │
│   │   ├── types/
│   │   │   ├── layer.types.ts
│   │   │   ├── map.types.ts
│   │   │   └── user.types.ts
│   │   │
│   │   └── utils/
│   │       ├── geoUtils.ts
│   │       └── styleUtils.ts
│   │
│   ├── package.json
│   └── vite.config.ts
│
├── data/                                # 📁 Archivos de datos
│   ├── cliope.db                        # SQLite database
│   ├── layers/                          # GeoJSON files
│   │   ├── solar/
│   │   │   ├── enero_maximo.geojson
│   │   │   └── ...
│   │   └── biomasa/
│   │       ├── olivo.geojson
│   │       └── ...
│   ├── uploads/                         # Temporales
│   └── exports/                         # PNGs/PDFs generados
│
├── scripts/
│   ├── migrate-legacy.ts                # Migrar datos del viejo CLIOPE
│   ├── seed-categories.ts               # Seed inicial
│   └── backup.sh                        # Backup automático
│
├── .env                                 # Variables de entorno
├── .env.example
├── package.json
├── tsconfig.json
├── nest-cli.json
└── README.md
```

---

📄 **Documento:** Estructura de Directorios  
🏗️ **Proyecto:** Atlas CLIOPE V2 - Energías Renovables de Mendoza  
📅 **Fecha original:** Noviembre 4, 2025
