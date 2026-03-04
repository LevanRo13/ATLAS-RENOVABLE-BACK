# 🎯 **Decisión de Arquitectura: Monolito Modular - Atlas CLIOPE V2**

> Documento 2 de 12 — Extraído de `ARQUITECTURA_INFRAESTRUCTURA.md`

---

## **¿Por qué NO Microservicios?**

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

📄 **Documento:** Decisión de Arquitectura  
🏗️ **Proyecto:** Atlas CLIOPE V2 - Energías Renovables de Mendoza  
📅 **Fecha original:** Noviembre 4, 2025
