# 🗺️ **Schema Prisma Optimizado para SQLite - Atlas CLIOPE V2**

> Documento 5 de 12 — Extraído de `ARQUITECTURA_INFRAESTRUCTURA.md`

---

## **Schema Completo**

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

📄 **Documento:** Schema Prisma  
🏗️ **Proyecto:** Atlas CLIOPE V2 - Energías Renovables de Mendoza  
📅 **Fecha original:** Noviembre 4, 2025
