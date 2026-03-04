# 🤖 **SKILL: Instalador de Proyecto Base - Atlas CLIOPE V2**

> **Propósito:** Este archivo es una instrucción (skill/prompt) para que un agente de IA actúe como instalador automático del proyecto base Atlas CLIOPE V2.  
> **Uso:** Pega este contenido como prompt a un agente con acceso a terminal.

---

## INSTRUCCIONES PARA EL AGENTE

Eres un **agente instalador de proyectos**. Tu misión es configurar desde cero el proyecto **Atlas CLIOPE V2**, un monolito modular con NestJS (backend) + React (frontend) + SQLite (base de datos) + Prisma (ORM).

### CONTEXTO DEL PROYECTO
- **Nombre:** Atlas CLIOPE V2 - Energías Renovables de Mendoza
- **Stack:** NestJS 10 + React 18 + Vite + Prisma + SQLite
- **Entorno destino:** LXC Container con 2GB RAM, 2 CPU, Node.js 20
- **Dominio:** atlas.mendoza.gob.ar (proxy reverso ya configurado)

### DIRECTORIO DE TRABAJO
```
c:\Programas\Atlas\
```

### DOCUMENTACIÓN DE REFERENCIA
Antes de ejecutar cualquier paso, LEE los siguientes archivos de la carpeta `docs/` para entender la arquitectura completa:
- `docs/01_REQUISITOS_FUNCIONALES.md` — Qué debe hacer la app
- `docs/02_DECISION_ARQUITECTURA.md` — Por qué monolito modular
- `docs/03_ARQUITECTURA_PROPUESTA.md` — Diagrama general
- `docs/04_BASE_DE_DATOS.md` — SQLite vs PostgreSQL
- `docs/05_SCHEMA_PRISMA.md` — Modelos de datos completos
- `docs/06_ESTRUCTURA_DIRECTORIOS.md` — Árbol de carpetas objetivo
- `docs/07_CONFIGURACION_INFRAESTRUCTURA.md` — Setup LXC, Nginx, PM2
- `docs/08_OPTIMIZACIONES_RAM.md` — Tuning para 2GB RAM
- `docs/09_SEGURIDAD.md` — JWT, Roles, validación de uploads
- `docs/10_SISTEMA_EXPORTACION.md` — Export PNG/PDF
- `docs/11_MAPAS_GUARDADOS.md` — Sistema de mapas guardados
- `docs/12_RESUMEN_PROXIMOS_PASOS.md` — Roadmap

---

## PASOS A EJECUTAR (en orden)

### FASE 1: Inicializar proyecto NestJS

```bash
# 1. Instalar NestJS CLI globalmente
npm install -g @nestjs/cli

# 2. Crear proyecto NestJS (dentro de la carpeta Atlas actual)
nest new . --package-manager npm --skip-git

# 3. Verificar que funciona
npm run start:dev
# (detener con Ctrl+C después de verificar)
```

### FASE 2: Instalar dependencias del backend

```bash
# ORM y base de datos
npm install prisma @prisma/client
npx prisma init --datasource-provider sqlite

# Autenticación
npm install @nestjs/passport passport passport-jwt @nestjs/jwt bcrypt
npm install -D @types/passport-jwt @types/bcrypt

# Validación
npm install class-validator class-transformer

# Upload de archivos
npm install @nestjs/platform-express multer xlsx
npm install -D @types/multer

# Compresión y seguridad
npm install compression helmet
npm install -D @types/compression

# Rate limiting
npm install @nestjs/throttler

# Servir archivos estáticos (frontend build)
npm install @nestjs/serve-static

# Exportación PDF/PNG (Puppeteer)
npm install puppeteer

# Utilidades
npm install uuid slug
npm install -D @types/uuid
```

### FASE 3: Crear estructura de módulos NestJS

Genera los módulos usando el CLI de NestJS:

```bash
# Módulo de autenticación
nest generate module modules/auth
nest generate controller modules/auth
nest generate service modules/auth

# Módulo de capas
nest generate module modules/layers
nest generate controller modules/layers
nest generate service modules/layers

# Módulo de upload
nest generate module modules/upload
nest generate controller modules/upload
nest generate service modules/upload

# Módulo de mapas guardados
nest generate module modules/maps
nest generate controller modules/maps
nest generate service modules/maps

# Módulo de exportación
nest generate module modules/export
nest generate controller modules/export
nest generate service modules/export

# Guards y decoradores comunes
mkdir -p src/common/guards
mkdir -p src/common/decorators
mkdir -p src/common/interceptors
mkdir -p src/common/filters
mkdir -p src/config
```

### FASE 4: Configurar Prisma Schema

Copia el schema completo del archivo `docs/05_SCHEMA_PRISMA.md` al archivo `prisma/schema.prisma`. Luego:

```bash
# Generar migración inicial
npx prisma migrate dev --name init

# Generar el cliente Prisma
npx prisma generate
```

**IMPORTANTE:** Crea un `PrismaService` en NestJS:

```typescript
// src/prisma/prisma.service.ts
import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common'
import { PrismaClient } from '@prisma/client'

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    await this.$connect()
  }

  async onModuleDestroy() {
    await this.$disconnect()
  }
}
```

Y un `PrismaModule`:

```typescript
// src/prisma/prisma.module.ts
import { Global, Module } from '@nestjs/common'
import { PrismaService } from './prisma.service'

@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
```

### FASE 5: Inicializar frontend React con Vite

```bash
# Crear app React dentro de carpeta frontend/
npm create vite@latest frontend -- --template react-ts

# Entrar a frontend e instalar dependencias
cd frontend
npm install

# Instalar dependencias del mapa
npm install ol                    # OpenLayers
npm install @types/ol -D

# Routing
npm install react-router-dom

# UI básica
npm install @headlessui/react @heroicons/react

# HTTP client
npm install axios

# Volver al root
cd ..
```

### FASE 6: Crear carpetas de datos

```bash
mkdir -p data/layers/solar
mkdir -p data/layers/biomasa
mkdir -p data/uploads
mkdir -p data/exports/thumbnails
```

### FASE 7: Crear archivos de configuración

**`.env`:**
```env
NODE_ENV=development
PORT=3000
APP_URL=http://localhost:3000
DATABASE_URL="file:./data/cliope.db"
JWT_SECRET="dev-secret-cambiar-en-produccion"
JWT_EXPIRES_IN="7d"
MAX_FILE_SIZE=52428800
ALLOWED_EXTENSIONS=".xlsx,.xls,.csv,.geojson"
LOG_LEVEL="debug"
```

**`ecosystem.config.js`:**
```javascript
module.exports = {
  apps: [{
    name: 'cliope-atlas',
    script: 'dist/main.js',
    instances: 1,
    exec_mode: 'cluster',
    autorestart: true,
    watch: false,
    max_memory_restart: '1500M',
    node_args: '--max-old-space-size=1024',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    }
  }]
}
```

### FASE 8: Crear seed de datos iniciales

Crea `prisma/seed.ts` con categorías iniciales:

```typescript
import { PrismaClient } from '@prisma/client'
import * as bcrypt from 'bcrypt'

const prisma = new PrismaClient()

async function main() {
  // Crear usuario admin
  const adminPassword = await bcrypt.hash('admin123', 10)
  await prisma.user.upsert({
    where: { email: 'admin@mendoza.gob.ar' },
    update: {},
    create: {
      email: 'admin@mendoza.gob.ar',
      name: 'Administrador',
      passwordHash: adminPassword,
      role: 'ADMIN',
    },
  })

  // Crear categorías
  const categories = [
    { name: 'Energía Solar', slug: 'energia-solar', icon: '☀️', color: '#FFA500', order: 1 },
    { name: 'Biomasa', slug: 'biomasa', icon: '🌿', color: '#4CAF50', order: 2 },
    { name: 'Energía Eólica', slug: 'energia-eolica', icon: '💨', color: '#2196F3', order: 3 },
    { name: 'Geotermia', slug: 'geotermia', icon: '🌋', color: '#FF5722', order: 4 },
    { name: 'Hidroenergía', slug: 'hidroenergia', icon: '💧', color: '#00BCD4', order: 5 },
  ]

  for (const cat of categories) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {},
      create: cat,
    })
  }

  console.log('✅ Seed completado')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
```

Agregar al `package.json`:
```json
"prisma": {
  "seed": "ts-node prisma/seed.ts"
}
```

Luego ejecutar:
```bash
npm install -D ts-node
npx prisma db seed
```

### FASE 9: Verificación final

```bash
# Verificar que compila
npm run build

# Verificar que arranca
npm run start:dev

# Verificar Prisma Studio (ver datos)
npx prisma studio
```

---

## CRITERIOS DE ÉXITO

Al finalizar, el proyecto debe:
1. ✅ Compilar sin errores (`npm run build`)
2. ✅ Arrancar en dev (`npm run start:dev`) y responder en http://localhost:3000
3. ✅ Tener los 5 módulos NestJS creados (auth, layers, upload, maps, export)
4. ✅ Tener Prisma configurado con SQLite y todos los modelos migrados
5. ✅ Tener el frontend React inicializado en `frontend/`
6. ✅ Tener las carpetas de datos creadas (`data/layers/`, `data/uploads/`, `data/exports/`)
7. ✅ Tener el seed ejecutado (usuario admin + categorías)
8. ✅ Tener el archivo `.env` configurado para desarrollo

---

## NOTAS IMPORTANTES

- **NO** instales PostgreSQL — usamos SQLite embedido
- **NO** crees contenedores Docker por ahora — el deploy es directo con PM2
- **NO** configures Nginx — ya existe un proxy reverso HA
- Si algún paso falla, reporta el error exacto y propón una solución antes de continuar
- Lee los documentos de `docs/` cuando necesites detalle sobre algún componente
- El schema de Prisma está en `docs/05_SCHEMA_PRISMA.md` — cópialo textual

---

📄 **Skill:** Instalador de Proyecto Base  
🏗️ **Proyecto:** Atlas CLIOPE V2  
📅 **Creado:** Marzo 3, 2026  
**Versión:** 1.0
