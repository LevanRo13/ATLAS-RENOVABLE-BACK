# 🏗️ **Arquitectura Propuesta: NestJS Full-Stack + SSR - Atlas CLIOPE V2**

> Documento 3 de 12 — Extraído de `ARQUITECTURA_INFRAESTRUCTURA.md`

---

## **Diagrama de Arquitectura**

```
┌─────────────────────────────────────────────────────────────────┐
│                         PROXY REVERSO HA                         │
│                   (nginx - ya configurado)                       │
│                  https://atlas.mendoza.gob.ar                    │
└────────────────────────────┬────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│                      LXC CONTAINER (2GB RAM)                     │
│                                                                  │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │              NESTJS APPLICATION (Node.js 20)              │  │
│  │                      Puerto: 3000                          │  │
│  ├───────────────────────────────────────────────────────────┤  │
│  │                                                            │  │
│  │  📦 MODULES:                                              │  │
│  │  ├─ app.module.ts           (Root)                       │  │
│  │  ├─ layers.module.ts        (Gestión de capas)           │  │
│  │  ├─ maps.module.ts          (Mapas guardados)            │  │
│  │  ├─ upload.module.ts        (Excel → GeoJSON)            │  │
│  │  ├─ export.module.ts        (Download PNG/PDF)           │  │
│  │  ├─ auth.module.ts          (Autenticación)              │  │
│  │  └─ frontend.module.ts      (Sirve React build)          │  │
│  │                                                            │  │
│  │  🗄️ DATABASE:                                             │  │
│  │  └─ SQLite (embedded - archivo .db)                      │  │
│  │     └─ Prisma ORM                                         │  │
│  │                                                            │  │
│  │  📁 FILESYSTEM:                                           │  │
│  │  ├─ /data/layers/          (GeoJSON files)               │  │
│  │  ├─ /data/uploads/         (Excel/CSV temporales)        │  │
│  │  ├─ /data/exports/         (PNG/PDF generados)           │  │
│  │  └─ /public/               (Frontend build)              │  │
│  │                                                            │  │
│  └───────────────────────────────────────────────────────────┘  │
│                                                                  │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │           PM2 PROCESS MANAGER (Auto-restart)              │  │
│  └───────────────────────────────────────────────────────────┘  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

📄 **Documento:** Arquitectura Propuesta  
🏗️ **Proyecto:** Atlas CLIOPE V2 - Energías Renovables de Mendoza  
📅 **Fecha original:** Noviembre 4, 2025
