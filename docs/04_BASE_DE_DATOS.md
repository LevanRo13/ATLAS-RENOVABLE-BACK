# 🗄️ **Base de Datos: SQLite - Atlas CLIOPE V2**

> Documento 4 de 12 — Extraído de `ARQUITECTURA_INFRAESTRUCTURA.md`

---

## **¿Por qué SQLite en vez de PostgreSQL?**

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

---

## **¿Qué va en SQLite vs Filesystem?**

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

📄 **Documento:** Base de Datos  
🏗️ **Proyecto:** Atlas CLIOPE V2 - Energías Renovables de Mendoza  
📅 **Fecha original:** Noviembre 4, 2025
