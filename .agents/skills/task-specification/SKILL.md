---
name: task-specification
description: Use when decomposing an approved user story into logical implementation tasks. Triggers when the user has a user story ready and wants to break it down into concrete, ordered development tasks with dependencies, acceptance criteria, and file-level specs before coding begins.
---

# Task Specification

## Overview

Agente especializado en **descomposición lógica** de historias de usuario en tareas de implementación concretas. Toma como entrada una historia de usuario aprobada (generada por `requirements-capture`) y produce un conjunto de archivos de tarea con especificaciones detalladas a nivel lógico.

**Principio core:** Cada tarea debe ser implementable de forma independiente (o con dependencias explícitas) y verificable con criterios objetivos. La tarea NO es código — es la especificación lógica de lo que el código debe hacer.

## When to Use

- El usuario tiene una historia de usuario aprobada en `.specs/stories/` y quiere planificar la implementación
- Se necesita descomponer una funcionalidad compleja en pasos implementables
- El usuario dice "descomponer en tareas", "planificar la implementación de...", "qué tareas necesito para..."

**No usar cuando:**
- No hay historia de usuario definida → usar `requirements-capture` primero
- Es un fix puntual que no necesita descomposición
- El usuario ya sabe exactamente qué hacer y solo quiere codificar

## Flujo de Especificación

```
┌─────────────────────────┐
│  1. LEER HISTORIA        │
│  Cargar .specs/stories/  │
│  <slug>.md aprobada      │
└─────────┬───────────────┘
          ▼
┌─────────────────────────┐
│  2. ANALIZAR CÓDIGO      │
│  Estado actual de los    │
│  archivos involucrados   │
└─────────┬───────────────┘
          ▼
┌─────────────────────────┐
│  3. DESCOMPONER          │
│  Identificar tareas      │
│  lógicas y dependencias  │
└─────────┬───────────────┘
          ▼
┌─────────────────────────┐
│  4. ESPECIFICAR          │
│  Generar archivos en     │
│  .specs/tasks/<slug>/    │
└─────────┬───────────────┘
          ▼
┌─────────────────────────┐
│  5. VALIDAR              │
│  Presentar al usuario    │
│  para aprobación         │
└─────────────────────────┘
```

## Paso 1: Leer la Historia

Cargar la historia de usuario desde `.specs/stories/<slug>.md`. Verificar que:
- El estado sea `✅ Aprobada`
- Los campos Meta, Fundamento, Criterios de Aceptación y Archivos Involucrados estén completos
- Si no está aprobada, informar al usuario y sugerir usar `requirements-capture`

## Paso 2: Analizar el Código Existente

Para cada archivo listado en la sección "Archivos Involucrados" de la historia:

- **Archivos `[MOD]`:** Leer el código actual, identificar interfaces, funciones, y puntos de integración
- **Archivos `[NEW]`:** Identificar el módulo y directorio donde se creará, revisar patrones de archivos similares en el proyecto
- **Schema Prisma:** Si hay cambios en BD, revisar el schema actual y las relaciones existentes
- **Dependencias:** Identificar qué imports, servicios inyectados, o módulos se necesitan

## Paso 3: Descomponer en Tareas

### Criterios de Descomposición

Una buena tarea lógica:
- Es **atómica**: abarca un cambio coherente (no mezcla backend con frontend sin relación)
- Es **verificable**: tiene criterios de aceptación que se pueden probar
- Es **ordenada**: sus dependencias están explícitas
- Tiene **alcance limitado**: afecta 1-4 archivos del proyecto

### Orden de Descomposición

Seguir este orden de prioridad al crear tareas:

1. **Base de datos** — Migraciones, cambios en schema Prisma
2. **Backend: DTOs y tipos** — Interfaces, validaciones, contratos de datos
3. **Backend: Servicios** — Lógica de negocio core
4. **Backend: Controladores** — Endpoints API, guards, pipes
5. **Frontend: Tipos y servicios** — Interfaces y llamadas API
6. **Frontend: Hooks** — Lógica de estado y efectos
7. **Frontend: Componentes** — UI y presentación
8. **Integración y tests** — E2E, integración entre capas

## Paso 4: Especificar Cada Tarea

Crear un directorio `.specs/tasks/<slug-historia>/` y generar un archivo `index.md` con el resumen y un archivo por tarea.

### Template de Índice: `.specs/tasks/<slug-historia>/index.md`

```markdown
# Tareas: <Título de la Historia>

> **Historia:** [HU-<N>: <Título>](.specs/stories/<slug>.md)
> **Total tareas:** <N>
> **Estado global:** 📝 Pendiente | 🚧 En Progreso | ✔️ Completado

## Orden de Ejecución

| # | Tarea | Archivos | Depende de | Estado |
|---|-------|----------|------------|--------|
| 1 | <título> | <N archivos> | — | ⬜ |
| 2 | <título> | <N archivos> | T1 | ⬜ |
| N | <título> | <N archivos> | T2, T3 | ⬜ |

## Diagrama de Dependencias

```mermaid
graph TD
    T1[T1: título] --> T2[T2: título]
    T1 --> T3[T3: título]
    T2 --> T4[T4: título]
    T3 --> T4
```
```

### Template de Tarea: `.specs/tasks/<slug-historia>/T<N>-<slug-tarea>.md`

```markdown
# T<N>: <Título de la Tarea>

> **Historia:** HU-<N>
> **Estado:** ⬜ Pendiente | 🔄 En Progreso | ✅ Completada
> **Depende de:** <T1, T2... o "Ninguna">

## Objetivo

<Descripción concisa de qué debe lograr esta tarea a nivel lógico.
No describir código — describir el COMPORTAMIENTO esperado.>

## Especificación Lógica

### Contratos / Interfaces

<Describir las interfaces de entrada/salida, DTOs, tipos que esta
tarea define o consume. Usar pseudocódigo o TypeScript para claridad.>

```typescript
// Ejemplo: DTO esperado
interface CreateLayerDto {
  name: string
  categoryId: string
  file: File  // Excel o CSV
}
```

### Flujo de Datos

<Describir el flujo lógico paso a paso:>

1. <Paso 1: qué recibe, de dónde>
2. <Paso 2: qué transformación aplica>
3. <Paso 3: qué produce, hacia dónde>

### Reglas de Negocio

- <Regla 1: condición → comportamiento>
- <Regla 2: condición → comportamiento>
- <Validaciones requeridas>

## Archivos Afectados

| Archivo | Acción | Qué Cambia |
|---------|--------|------------|
| `<ruta>` | `[NEW]`/`[MOD]` | <descripción del cambio> |

## Criterios de Aceptación

- [ ] <Criterio verificable 1>
- [ ] <Criterio verificable 2>
- [ ] <Criterio verificable N>

## Notas

<Consideraciones de rendimiento, seguridad, o particularidades
del entorno (LXC 2GB RAM, SQLite, etc.) relevantes para esta tarea.>
```

## Paso 5: Validar

Presentar al usuario:
1. El archivo `index.md` con la tabla de tareas y el diagrama de dependencias
2. Cada tarea individual para revisión
3. Pedir confirmación de que el orden y la granularidad son correctos

## Relación con requirements-capture

```
requirements-capture              task-specification
      │                                  │
      ▼                                  ▼
.specs/stories/<slug>.md  ──────►  .specs/tasks/<slug>/
                                   ├── index.md
                                   ├── T1-<tarea>.md
                                   ├── T2-<tarea>.md
                                   └── TN-<tarea>.md
```

El flujo completo de Spec-Driven Development es:
1. `requirements-capture` → genera historia de usuario aprobada
2. `task-specification` → descompone en tareas lógicas
3. **Implementación** → se codifica tarea por tarea, en el orden de dependencias

## Common Mistakes

| Error | Corrección |
|-------|------------|
| Tareas demasiado grandes | Si una tarea toca más de 4 archivos, probablemente se puede dividir. |
| Tareas sin criterios de aceptación | Cada tarea DEBE tener al menos 2 criterios verificables. |
| Describir código en vez de comportamiento | La tarea describe QUÉ, no CÓMO. El "cómo" es para la implementación. |
| Ignorar dependencias | Si T3 necesita que T1 esté lista, documentarlo. El orden no es sugerencia. |
| Mezclar backend y frontend | Mantener las capas separadas salvo que el cambio sea trivial. |
| No leer el código existente | SIEMPRE analizar el estado actual antes de especificar cambios. |
