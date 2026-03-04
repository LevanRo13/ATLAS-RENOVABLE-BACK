# 🏗️ **Arquitectura e Infraestructura Completa - Atlas CLIOPE V2**

## 📋 **Requisitos Funcionales Confirmados**

### **Core Features**
```yaml
✅ Mapa interactivo con múltiples capas
✅ Sistema de filtros por atributos numéricos
✅ Etiquetas dinámicas con valores
✅ Descarga de mapas personalizados (PNG/PDF)
✅ Perfiles de usuario con mapas guardados
✅ Panel de administración para gestionar capas
✅ Upload Excel/CSV → GeoJSON automático
```

### **Infraestructura Disponible**
```yaml
Hardware:
  - LXC Container (Linux)
  - 2 CPU cores
  - 2GB RAM
  - 8GB Disco (ampliable)
  - Acceso vía Proxy Reverso HA

Objetivo:
  - Maximizar rendimiento con recursos limitados
  - Minimizar costos (sin servicios cloud pagos)
  - Self-hosted completo
```

---

## 🎯 **Decisión de Arquitectura: Monolito Modular**

### **¿Por qué NO Microservicios?**

```
❌ Microservicios (React + NestJS separados):
   - Requiere 2 servidores o contenedores
   - Mayor overhead de comunicación
   - Más complejo de deployar
   - Desperdicia recursos en tu LXC (2GB RAM)

✅ Monolito Modular (NestJS Full-Stack):
   - 1 solo servidor Node.js
   - Sirve frontend + backend + API
   - Menor uso de RAM (~800MB vs 1.5GB)
   - Deploy más simple
   - Perfecto para self-hosted
```

---

## 🏗️ **Arquitectura Propuesta: NestJS Full-Stack + SSR**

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

## 🗄️ **Base de Datos: SQLite (Decisión Clave)**

### **¿Por qué SQLite en vez de PostgreSQL?**

```yaml
✅ SQLite:
  Ventajas:
    - Zero-config (archivo .db)
    - Sin daemon separado (0 overhead)
    - Usa ~50MB RAM vs PostgreSQL ~200MB
    - Perfecto para < 100k registros
    - Backups = copiar archivo
    - Transacciones ACID completas
  
  Ideal para:
    - Self-hosted en LXC limitado
    - Datos estructurados (metadata)
    - GeoJSON en filesystem

❌ PostgreSQL:
  Desventajas:
    - Requiere daemon (200MB RAM base)
    - Configuración compleja
    - Overhead para tu caso de uso
    - Matar moscas a cañonazos
```

### **¿Qué va en SQLite vs Filesystem?**

```
📊 SQLite Database:
├─ users (id, email, name, password_hash, role)
├─ categories (id, name, slug, icon, color)
├─ layers (id, name, slug, category_id, file_path, metadata)
├─ saved_maps (id, user_id, name, config, created_at)
├─ upload_logs (id, user_id, file_name, status, created_at)
└─ sessions (id, user_id, token, expires_at)

Total estimado: ~10-50 MB

📁 Filesystem (archivos grandes):
├─ /data/layers/*.geojson (5-50 MB cada uno)
├─ /data/uploads/*.xlsx (temporales)
└─ /data/exports/*.png (capturas de mapa)

Total estimado: ~500 MB - 2 GB
```

---

## 🗺️ **Schema Prisma Optimizado para SQLite**

```prisma
// prisma/schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite"
  url      = "file:./cliope.db"
}

// ============================================
// USUARIOS Y AUTENTICACIÓN
// ============================================

model User {
  id           String   @id @default(uuid())
  email        String   @unique
  name         String
  passwordHash String   // bcrypt hash
  role         UserRole @default(VIEWER)
  
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
  
  // Relaciones
  savedMaps    SavedMap[]
  uploadLogs   UploadLog[]
  sessions     Session[]
}

enum UserRole {
  ADMIN    // Puede subir capas, editar config
  EDITOR   // Puede crear mapas y guardarlos
  VIEWER   // Solo visualización (usuarios públicos)
}

model Session {
  id        String   @id @default(uuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  token     String   @unique
  expiresAt DateTime
  createdAt DateTime @default(now())
  
  @@index([userId])
  @@index([token])
}

// ============================================
// CATEGORÍAS Y CAPAS
// ============================================

model Category {
  id        String   @id @default(uuid())
  name      String   @unique  // "Energía Solar"
  slug      String   @unique  // "energia-solar"
  icon      String?             // "☀️"
  color     String?             // "#FFA500"
  order     Int      @default(0)
  
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  
  layers    Layer[]
}

model Layer {
  id              String   @id @default(uuid())
  name            String                 // "Enero Máximo"
  slug            String   @unique       // "enero-maximo"
  description     String?
  
  // Archivo (ruta relativa)
  filePath        String                 // "layers/solar/enero_maximo.geojson"
  fileSize        Int?                   // bytes
  featureCount    Int      @default(0)
  
  // Categoría
  categoryId      String
  category        Category @relation(fields: [categoryId], references: [id])
  
  // Visualización (defaults del manual)
  visible         Boolean  @default(false)
  opacity         Float    @default(1.0)
  zIndex          Int      @default(1)
  
  // Estilo
  styleType       String   @default("graduated")  // graduated, heatmap, choropleth
  colorScheme     String   @default("YlOrRd")
  
  // Metadata
  metadata        LayerMetadata?
  
  // Auditoría
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
  uploadedBy      String?
  
  @@index([categoryId])
  @@index([slug])
}

model LayerMetadata {
  id            String   @id @default(uuid())
  layerId       String   @unique
  layer         Layer    @relation(fields: [layerId], references: [id], onDelete: Cascade)
  
  // Información geográfica
  bbox          String?  // JSON string: "[minLng, minLat, maxLng, maxLat]"
  projection    String   @default("EPSG:4326")
  geometryType  String?  // Point, LineString, Polygon
  
  // Fuente
  source        String?
  sourceUrl     String?
  year          Int?
  
  // Atributos disponibles para filtros (JSON string)
  attributes    String   // "[{name:'BIOMASA',type:'number',unit:'t/año'}]"
  
  // Estadísticas (JSON string)
  stats         String?  // "{BIOMASA:{min:0,max:5000,avg:1200}}"
  
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
}

// ============================================
// MAPAS GUARDADOS (Feature de usuario)
// ============================================

model SavedMap {
  id          String   @id @default(uuid())
  userId      String
  user        User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  
  name        String                    // "Mi análisis biomasa enero"
  description String?
  
  // Configuración del mapa (JSON string)
  config      String                    // JSON con capas activas, filtros, zoom, centro
  
  // Thumbnail (opcional - ruta a imagen)
  thumbnail   String?                   // "exports/thumbnails/uuid.png"
  
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  @@index([userId])
}

// Ejemplo de config JSON:
// {
//   "layers": ["solar_max_enero", "biomasa_olivo"],
//   "filters": [
//     {"layerId": "biomasa_olivo", "attribute": "BIOMASA", "min": 500, "max": 2000}
//   ],
//   "labels": {"enabled": true, "attribute": "BIOMASA", "fontSize": 12},
//   "center": [-68.8458, -32.8895],
//   "zoom": 10
// }

// ============================================
// LOGS DE UPLOADS (Auditoría)
// ============================================

model UploadLog {
  id            String   @id @default(uuid())
  userId        String
  user          User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  
  fileName      String
  fileSize      Int
  fileType      String   // "excel", "csv", "geojson"
  
  // Resultado
  status        String   // "success", "error", "processing"
  errorMessage  String?
  featuresCount Int?
  
  // Datos generados
  generatedLayerId String?
  
  uploadedAt    DateTime @default(now())
  
  @@index([userId])
  @@index([uploadedAt])
}
```

---

## 🏛️ **Estructura de Directorios Completa**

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

## 🔧 **Configuración de Infraestructura**

### **1. Setup del LXC Container**

```bash
# En tu Proxmox, crear LXC Ubuntu 22.04
pct create 100 local:vztmpl/ubuntu-22.04-standard_22.04-1_amd64.tar.zst \
  --hostname cliope-atlas \
  --cores 2 \
  --memory 2048 \
  --swap 512 \
  --rootfs local-lvm:8 \
  --net0 name=eth0,bridge=vmbr0,ip=dhcp

# Iniciar container
pct start 100

# Entrar al container
pct enter 100
```

### **2. Instalación de Dependencias**

```bash
# Actualizar sistema
apt update && apt upgrade -y

# Instalar Node.js 20 LTS
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt install -y nodejs

# Instalar PM2 globalmente
npm install -g pm2

# Instalar herramientas de build
apt install -y build-essential python3 git

# Para generación de PDFs (Puppeteer)
apt install -y \
  chromium-browser \
  libx11-xcb1 \
  libxcomposite1 \
  libxcursor1 \
  libxdamage1 \
  libxi6 \
  libxtst6 \
  libnss3 \
  libcups2 \
  libxss1 \
  libxrandr2 \
  libasound2 \
  libpangocairo-1.0-0 \
  libatk1.0-0 \
  libatk-bridge2.0-0 \
  libgtk-3-0

# Crear usuario para la app
useradd -m -s /bin/bash cliope
mkdir -p /opt/cliope
chown cliope:cliope /opt/cliope
```

### **3. Configuración de Nginx (en tu Proxy Reverso HA)**

```nginx
# /etc/nginx/sites-available/atlas.mendoza.gob.ar

upstream cliope_backend {
    server 10.0.0.100:3000;  # IP del LXC
}

server {
    listen 80;
    server_name atlas.mendoza.gob.ar;
    
    # Redirigir a HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name atlas.mendoza.gob.ar;
    
    # Certificados SSL (Let's Encrypt)
    ssl_certificate /etc/letsencrypt/live/atlas.mendoza.gob.ar/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/atlas.mendoza.gob.ar/privkey.pem;
    
    # Configuración SSL moderna
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_prefer_server_ciphers on;
    ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512;
    
    # Headers de seguridad
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "no-referrer-when-downgrade" always;
    
    # Límites de tamaño (para uploads)
    client_max_body_size 50M;
    
    # Timeouts
    proxy_connect_timeout 60s;
    proxy_send_timeout 60s;
    proxy_read_timeout 60s;
    
    # Logs
    access_log /var/log/nginx/cliope-access.log;
    error_log /var/log/nginx/cliope-error.log;
    
    # Proxy a NestJS
    location / {
        proxy_pass http://cliope_backend;
        proxy_http_version 1.1;
        
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        
        proxy_cache_bypass $http_upgrade;
    }
    
    # Cache para archivos estáticos
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
        proxy_pass http://cliope_backend;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
    
    # No cache para API
    location /api/ {
        proxy_pass http://cliope_backend;
        proxy_cache_bypass $http_upgrade;
        add_header Cache-Control "no-store, no-cache, must-revalidate";
    }
}
```

### **4. Deploy del Proyecto**

```bash
# Como usuario cliope
su - cliope
cd /opt/cliope

# Clonar proyecto (o subir archivos)
git clone https://github.com/tu-org/cliope-v2.git .

# Instalar dependencias backend
npm install

# Instalar dependencias frontend
cd frontend
npm install
npm run build  # Build de producción
cd ..

# Configurar variables de entorno
cp .env.example .env
nano .env
```

### **5. Variables de Entorno (.env)**

```bash
# .env

# Aplicación
NODE_ENV=production
PORT=3000
APP_URL=https://atlas.mendoza.gob.ar

# Base de datos
DATABASE_URL="file:./data/cliope.db"

# JWT
JWT_SECRET="tu-secret-super-seguro-aqui-cambiar"
JWT_EXPIRES_IN="7d"

# Uploads
MAX_FILE_SIZE=52428800  # 50MB en bytes
ALLOWED_EXTENSIONS=".xlsx,.xls,.csv,.geojson"

# Puppeteer (para export)
PUPPETEER_EXECUTABLE_PATH="/usr/bin/chromium-browser"

# Logs
LOG_LEVEL="info"

# Email (opcional - para notificaciones)
SMTP_HOST="smtp.mendoza.gob.ar"
SMTP_PORT=587
SMTP_USER=""
SMTP_PASS=""
ADMIN_EMAIL="admin@mendoza.gob.ar"
```

### **6. Inicialización de BD**

```bash
# Generar cliente Prisma
npx prisma generate

# Ejecutar migraciones
npx prisma migrate deploy

# Seed de datos iniciales
npm run seed
```

### **7. PM2 Ecosystem Config**

```javascript
// ecosystem.config.js

module.exports = {
  apps: [
    {
      name: 'cliope-atlas',
      script: 'dist/main.js',
      instances: 1,  // Con 2GB RAM, 1 instancia es suficiente
      exec_mode: 'cluster',
      
      // Auto-restart
      autorestart: true,
      watch: false,
      max_memory_restart: '1500M',
      
      // Logs
      error_file: '/opt/cliope/logs/error.log',
      out_file: '/opt/cliope/logs/out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      
      // Variáveis de entorno
      env: {
        NODE_ENV: 'production',
        PORT: 3000
      }
    }
  ]
}
```

### **8. Iniciar con PM2**

```bash
# Build del proyecto
npm run build

# Iniciar con PM2
pm2 start ecosystem.config.js

# Guardar configuración PM2
pm2 save

# Configurar PM2 para iniciar al boot
pm2 startup systemd -u cliope --hp /home/cliope

# Ver logs
pm2 logs cliope-atlas

# Monitoreo
pm2 monit
```

---

## 📊 **Optimizaciones para 2GB RAM**

### **1. Configuración de Node.js**

```bash
# En ecosystem.config.js, limitar heap de Node
node_args: '--max-old-space-size=1024'  # 1GB max heap
```

### **2. Compresión de Respuestas**

```typescript
// main.ts
import compression from 'compression'

app.use(compression())  // Gzip responses
```

### **3. Rate Limiting**

```typescript
// main.ts
import rateLimit from 'express-rate-limit'

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,  // 15 minutos
  max: 100  // 100 requests por IP
})

app.use('/api/', limiter)
```

### **4. Lazy Loading de Capas**

```typescript
// layers.service.ts
async getLayerGeoJSON(id: string) {
  // No cargar en memoria, stream directo
  const filePath = path.join(process.cwd(), 'data/layers', layer.filePath)
  return createReadStream(filePath)
}
```

---

## 🔐 **Seguridad**

### **1. Autenticación JWT**

```typescript
// auth/jwt.strategy.ts
import { Strategy, ExtractJwt } from 'passport-jwt'

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: process.env.JWT_SECRET
    })
  }
  
  async validate(payload: any) {
    return { 
      userId: payload.sub, 
      email: payload.email, 
      role: payload.role 
    }
  }
}
```

### **2. Roles Guard**

```typescript
// guards/roles.guard.ts
@Injectable()
export class RolesGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.get<UserRole[]>(
      'roles', 
      context.getHandler()
    )
    
    if (!requiredRoles) return true
    
    const request = context.switchToHttp().getRequest()
    const user = request.user
    
    return requiredRoles.includes(user.role)
  }
}
```

### **3. Upload Validation**

```typescript
// upload/upload.service.ts
async validateFile(file: Express.Multer.File) {
  // Validar tamaño
  if (file.size > MAX_FILE_SIZE) {
    throw new BadRequestException('File too large')
  }
  
  // Validar extensión
  const ext = path.extname(file.originalname)
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    throw new BadRequestException('Invalid file type')
  }
  
  // Validar contenido (magic bytes)
  const buffer = file.buffer.slice(0, 4)
  // ... validación de magic bytes
}
```

---

## 📥 **Sistema de Exportación (Download de Mapas)**

### **Export Controller**

```typescript
// export/export.controller.ts
import { Controller, Get, Param, Res, Query } from '@nestjs/common'
import { Response } from 'express'
import { ExportService } from './export.service'

@Controller('api/export')
export class ExportController {
  constructor(private exportService: ExportService) {}
  
  @Get('png/:mapId')
  async exportToPNG(
    @Param('mapId') mapId: string,
    @Query('width') width: number = 1920,
    @Query('height') height: number = 1080,
    @Res() res: Response
  ) {
    const buffer = await this.exportService.generatePNG(mapId, width, height)
    
    res.set({
      'Content-Type': 'image/png',
      'Content-Disposition': `attachment; filename="mapa-${mapId}.png"`,
      'Content-Length': buffer.length
    })
    
    res.send(buffer)
  }
  
  @Get('pdf/:mapId')
  async exportToPDF(
    @Param('mapId') mapId: string,
    @Res() res: Response
  ) {
    const buffer = await this.exportService.generatePDF(mapId)
    
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="mapa-${mapId}.pdf"`
    })
    
    res.send(buffer)
  }
}
```

### **PNG Generator (Puppeteer)**

```typescript
// export/generators/png.generator.ts
import puppeteer from 'puppeteer'

export class PNGGenerator {
  async generate(mapConfig: any, width: number, height: number): Promise<Buffer> {
    const browser = await puppeteer.launch({
      executablePath: process.env.PUPPETEER_EXECUTABLE_PATH,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    })
    
    const page = await browser.newPage()
    await page.setViewport({ width, height })
    
    // Renderizar HTML con mapa
    const html = this.buildMapHTML(mapConfig)
    await page.setContent(html)
    
    // Esperar a que el mapa cargue
    await page.waitForSelector('#map.loaded', { timeout: 10000 })
    
    // Capturar screenshot
    const screenshot = await page.screenshot({
      type: 'png',
      fullPage: false
    })
    
    await browser.close()
    
    return screenshot
  }
  
  private buildMapHTML(config: any): string {
    // Generar HTML estático con OpenLayers
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/ol@latest/ol.css">
        <script src="https://cdn.jsdelivr.net/npm/ol@latest/dist/ol.js"></script>
        <style>
          #map { width: 100%; height: 100vh; }
        </style>
      </head>
      <body>
        <div id="map"></div>
        <script>
          // Código para renderizar mapa con config
          ${this.generateMapScript(config)}
        </script>
      </body>
      </html>
    `
  }
}
```

---

## 💾 **Sistema de Mapas Guardados**

### **Save Map Component (Frontend)**

```typescript
// frontend/src/components/User/SaveMapDialog.tsx
import React from 'react'
import { useMap } from '@/hooks/useMap'
import { useLayers } from '@/hooks/useLayers'
import { mapService } from '@/services/map.service'

export const SaveMapDialog: React.FC = () => {
  const { map } = useMap()
  const { activeLayers, filters, labels } = useLayers()
  
  const handleSave = async (name: string, description: string) => {
    // Capturar configuración actual
    const config = {
      layers: Array.from(activeLayers.keys()),
      filters: filters.getAll(),
      labels: labels.getConfig(),
      center: map.getView().getCenter(),
      zoom: map.getView().getZoom()
    }
    
    // Generar thumbnail (captura pequeña)
    const canvas = map.getViewport().querySelector('canvas')
    const thumbnail = canvas.toDataURL('image/png')
    
    // Guardar en backend
    await mapService.saveMap({
      name,
      description,
      config,
      thumbnail
    })
  }
  
  return (
    // ... UI del diálogo
  )
}
```

### **Maps Service (Backend)**

```typescript
// maps/maps.service.ts
@Injectable()
export class MapsService {
  constructor(private prisma: PrismaService) {}
  
  async saveMap(userId: string, dto: SaveMapDto) {
    // Guardar en BD
    const savedMap = await this.prisma.savedMap.create({
      data: {
        userId,
        name: dto.name,
        description: dto.description,
        config: JSON.stringify(dto.config)
      }
    })
    
    // Guardar thumbnail si existe
    if (dto.thumbnail) {
      const thumbnailPath = await this.saveThumbnail(
        savedMap.id, 
        dto.thumbnail
      )
      
      await this.prisma.savedMap.update({
        where: { id: savedMap.id },
        data: { thumbnail: thumbnailPath }
      })
    }
    
    return savedMap
  }
  
  async getUserMaps(userId: string) {
    return this.prisma.savedMap.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' }
    })
  }
  
  async loadMap(mapId: string) {
    const map = await this.prisma.savedMap.findUnique({
      where: { id: mapId }
    })
    
    return {
      ...map,
      config: JSON.parse(map.config)
    }
  }
  
  private async saveThumbnail(mapId: string, base64: string): Promise<string> {
    const buffer = Buffer.from(base64.split(',')[1], 'base64')
    const filename = `${mapId}.png`
    const filepath = path.join('data/exports/thumbnails', filename)
    
    await fs.promises.writeFile(filepath, buffer)
    
    return `exports/thumbnails/${filename}`
  }
}
```

---

## 🎯 **Resumen de Decisiones Clave**

### **¿Por qué esta arquitectura?**

```yaml
✅ Monolito Modular (NestJS):
   - Usa ~800MB RAM vs 1.5GB microservicios
   - Deploy simple (1 solo proceso)
   - Perfecto para self-hosted

✅ SQLite en vez de PostgreSQL:
   - Ahorra ~200MB RAM
   - Zero-config
   - Backups = copiar archivo
   - Suficiente para < 100k registros

✅ GeoJSON en Filesystem:
   - Archivos grandes (5-50MB)
   - No sobrecargar BD
   - Streaming directo al cliente
   - CDN-friendly

✅ PM2 para gestión:
   - Auto-restart en crashes
   - Clustering (si expandes RAM)
   - Monitoreo integrado
   - Logs centralizados

✅ Nginx como proxy:
   - SSL termination
   - Load balancing futuro
   - Cache de estáticos
   - Rate limiting
```

---

## 📋 **Próximos Pasos**

**Semana 1: Setup infraestructura**
```bash
1. Crear LXC container
2. Instalar Node.js + PM2
3. Configurar Nginx en proxy
4. Obtener certificado SSL
```

**Semana 2: Proyecto base**
```bash
1. Inicializar NestJS
2. Setup Prisma + SQLite
3. Migrar datos legacy
4. Frontend básico React
```

**Semana 3-4: Features core**
```bash
1. Sistema de autenticación
2. CRUD de capas
3. Upload Excel → GeoJSON
4. Filtros y etiquetas
```

**Semana 5-6: Features avanzadas**
```bash
1. Mapas guardados
2. Exportación PNG/PDF
3. Panel de administración
4. Testing + Deploy
```

---

**Documento creado:** Noviembre 4, 2025  
**Versión:** 1.0  
**Proyecto:** Atlas CLIOPE V2 - Energías Renovables de Mendoza
