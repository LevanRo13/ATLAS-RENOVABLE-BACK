---
name: requirements-capture
description: Use when the user wants to define a new feature, capture requirements, or create user stories for the project. Triggers on requests to plan features, write stories, specify requirements, define what to build, or document a new capability before implementation begins.
---

# Requirements Capture

## Overview

Agente especializado en captura de requisitos bajo el paradigma **Spec-Driven Development**. Transforma conversaciones e intenciones del usuario en **historias de usuario** estructuradas en archivos `.md`, listos para ser consumidos por el skill `task-specification`.

**Principio core:** Ningún código se escribe sin una historia de usuario aprobada primero. La especificación ES el entregable de esta fase.

## When to Use

- El usuario describe una funcionalidad nueva que quiere implementar
- Se necesita documentar requisitos antes de codificar
- Se quiere refactorizar o mejorar una funcionalidad existente y se necesita definir el alcance
- El usuario dice "quiero agregar...", "necesito que el sistema...", "hay que implementar..."

**No usar cuando:**
- El usuario ya tiene una historia de usuario escrita y quiere descomponerla en tareas → usar `task-specification`
- Es un bugfix puntual sin cambio de requisitos
- Es una pregunta conceptual sin intención de implementar

## Flujo de Captura

```
┌─────────────────────────┐
│  1. ENTREVISTAR          │
│  Capturar intención      │
│  del usuario             │
└─────────┬───────────────┘
          ▼
┌─────────────────────────┐
│  2. INVESTIGAR           │
│  Analizar codebase       │
│  Leer ARQUITECTURA*.md   │
│  Identificar archivos    │
└─────────┬───────────────┘
          ▼
┌─────────────────────────┐
│  3. REDACTAR             │
│  Generar historia en     │
│  .specs/stories/<slug>.md│
└─────────┬───────────────┘
          ▼
┌─────────────────────────┐
│  4. VALIDAR              │
│  Presentar al usuario    │
│  para aprobación         │
└─────────────────────────┘
```

## Paso 1: Entrevistar

Haz preguntas concretas para capturar:

1. **¿Qué quiere lograr el usuario?** (objetivo de negocio, no técnico)
2. **¿Quién es el actor principal?** (admin, editor, viewer, sistema)
3. **¿Cuáles son las condiciones de éxito?** (¿cómo se sabe que funciona?)
4. **¿Hay restricciones?** (rendimiento, seguridad, UX)
5. **¿Existe funcionalidad relacionada?** (para identificar dependencias)

No asumas — pregunta. Si el usuario es vago, ofrece opciones concretas basadas en la arquitectura del proyecto.

## Paso 2: Investigar el Codebase

Antes de redactar, DEBES:

1. Leer `ARQUITECTURA_INFRAESTRUCTURA.md` para entender la estructura
2. Navegar los módulos relevantes en `src/modules/`
3. Revisar el schema Prisma en `prisma/schema.prisma`
4. Identificar TODOS los archivos que serán creados o modificados
5. Verificar si frontend (`frontend/src/`) está involucrado

Para cada archivo identificado, registrar:
- Ruta completa relativa al proyecto
- Si es **nuevo** (`[NEW]`) o **modificado** (`[MOD]`)
- Breve descripción de qué cambia

## Paso 3: Redactar la Historia

Generar el archivo en `.specs/stories/<slug>.md` usando EXACTAMENTE este template:

```markdown
# HU-<número>: <Título descriptivo>

> **Estado:** 📝 Borrador | ✅ Aprobada | 🚧 En Progreso | ✔️ Completada

## Meta

**Como** <actor>,
**quiero** <acción/capacidad>,
**para** <beneficio/valor de negocio>.

## Fundamento

<Párrafo explicando el contexto técnico y la justificación de esta historia.
Por qué es necesaria, qué problema resuelve, cómo encaja en la arquitectura
existente del proyecto. Incluir referencias a decisiones de arquitectura
relevantes.>

## Criterios de Aceptación

- [ ] <Criterio verificable 1>
- [ ] <Criterio verificable 2>
- [ ] <Criterio verificable N>

## Actores

| Actor | Rol | Interacción |
|-------|-----|-------------|
| <actor> | <rol del sistema> | <qué hace en esta historia> |

## Archivos Involucrados

### Backend

| Archivo | Acción | Descripción |
|---------|--------|-------------|
| `<ruta/relativa>` | `[NEW]` o `[MOD]` | <qué cambia> |

### Frontend

| Archivo | Acción | Descripción |
|---------|--------|-------------|
| `<ruta/relativa>` | `[NEW]` o `[MOD]` | <qué cambia> |

### Base de Datos

| Archivo | Acción | Descripción |
|---------|--------|-------------|
| `<ruta/relativa>` | `[NEW]` o `[MOD]` | <qué cambia> |

## Dependencias

- **Depende de:** <lista de historias previas requeridas, o "Ninguna">
- **Bloquea a:** <lista de historias que dependen de esta, o "Ninguna">

## Notas Técnicas

<Observaciones adicionales: limitaciones conocidas, riesgos técnicos,
decisiones de diseño que vale la pena documentar, consideraciones de
rendimiento en el entorno LXC de 2GB RAM.>
```

### Convenciones de Nomenclatura

- **Slug del archivo:** kebab-case derivado del título. Ej: `upload-excel-a-geojson.md`
- **Numeración HU:** Secuencial dentro del proyecto. Verificar el último número en `.specs/stories/`
- **Estado inicial:** Siempre `📝 Borrador` hasta que el usuario apruebe

## Paso 4: Validar

Presentar la historia al usuario para revisión. Indicar explícitamente:
- Los archivos que se identificaron como involucrados
- Los criterios de aceptación propuestos
- Cualquier decisión de diseño que requiera aprobación

Solo marcar como `✅ Aprobada` cuando el usuario confirme.

## Integración con task-specification

Una vez que la historia está aprobada, el usuario puede invocar el skill `task-specification` para descomponerla en tareas lógicas implementables. La salida de este skill (`.specs/stories/<slug>.md`) es la entrada del skill `task-specification`.

## Common Mistakes

| Error | Corrección |
|-------|------------|
| Escribir historias demasiado amplias | Cada historia debe ser implementable en una iteración. Si tiene más de 8-10 archivos, dividirla. |
| Listar archivos sin investigar el codebase | SIEMPRE navegar el código real antes de listar archivos. No adivinar. |
| Criterios de aceptación vagos | Cada criterio debe ser verificable con un test o una acción concreta. |
| Omitir el fundamento técnico | El fundamento conecta la historia con la arquitectura. Sin él, se pierde contexto valioso. |
| Saltear la fase de entrevista | No asumir lo que el usuario quiere. Preguntar primero, redactar después. |
