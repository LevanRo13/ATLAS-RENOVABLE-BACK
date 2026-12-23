# .specs Directory

Este directorio contiene las especificaciones del proyecto bajo el paradigma Spec-Driven Development.

## Estructura

```
.specs/
├── stories/    # Historias de usuario (generadas por requirements-capture)
└── tasks/      # Tareas lógicas (generadas por task-specification)
```

## Flujo

1. **Capturar requisitos** → invocar skill `requirements-capture`
2. **Descomponer en tareas** → invocar skill `task-specification`
3. **Implementar** → codificar tarea por tarea
