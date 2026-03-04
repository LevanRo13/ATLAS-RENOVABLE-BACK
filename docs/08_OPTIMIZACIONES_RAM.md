# 📊 **Optimizaciones para 2GB RAM - Atlas CLIOPE V2**

> Documento 8 de 12 — Extraído de `ARQUITECTURA_INFRAESTRUCTURA.md`

---

## **1. Configuración de Node.js**

```bash
# En ecosystem.config.js, limitar heap de Node
node_args: '--max-old-space-size=1024'  # 1GB max heap
```

---

## **2. Compresión de Respuestas**

```typescript
// main.ts
import compression from 'compression'

app.use(compression())  // Gzip responses
```

---

## **3. Rate Limiting**

```typescript
// main.ts
import rateLimit from 'express-rate-limit'

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,  // 15 minutos
  max: 100  // 100 requests por IP
})

app.use('/api/', limiter)
```

---

## **4. Lazy Loading de Capas**

```typescript
// layers.service.ts
async getLayerGeoJSON(id: string) {
  // No cargar en memoria, stream directo
  const filePath = path.join(process.cwd(), 'data/layers', layer.filePath)
  return createReadStream(filePath)
}
```

---

📄 **Documento:** Optimizaciones para 2GB RAM  
🏗️ **Proyecto:** Atlas CLIOPE V2 - Energías Renovables de Mendoza  
📅 **Fecha original:** Noviembre 4, 2025
