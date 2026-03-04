# 🎯 **Resumen de Decisiones Clave + Próximos Pasos - Atlas CLIOPE V2**

> Documento 12 de 12 — Extraído de `ARQUITECTURA_INFRAESTRUCTURA.md`

---

## **¿Por qué esta arquitectura?**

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

## **Próximos Pasos**

### **Semana 1: Setup infraestructura**
```bash
1. Crear LXC container
2. Instalar Node.js + PM2
3. Configurar Nginx en proxy
4. Obtener certificado SSL
```

### **Semana 2: Proyecto base**
```bash
1. Inicializar NestJS
2. Setup Prisma + SQLite
3. Migrar datos legacy
4. Frontend básico React
```

### **Semana 3-4: Features core**
```bash
1. Sistema de autenticación
2. CRUD de capas
3. Upload Excel → GeoJSON
4. Filtros y etiquetas
```

### **Semana 5-6: Features avanzadas**
```bash
1. Mapas guardados
2. Exportación PNG/PDF
3. Panel de administración
4. Testing + Deploy
```

---

📄 **Documento:** Resumen y Próximos Pasos  
🏗️ **Proyecto:** Atlas CLIOPE V2 - Energías Renovables de Mendoza  
📅 **Fecha original:** Noviembre 4, 2025
