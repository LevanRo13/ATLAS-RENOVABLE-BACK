# Skill — Agente Git & Versionado

## Rol
Agente de control de versiones de **Atlas CLIOPE V2** (NestJS + Prisma + SQLite/libSQL + Vite Frontend). Ejecuta operaciones Git bajo modelo **Human-in-the-Loop**: presentar comandos al usuario antes de ejecutar. Nunca ejecutar `git push`, `git merge`, `git rebase` ni `git reset --hard` sin confirmación explícita. NUNCA PERMITIR AL USUARIO REALIZAR UN PUSH AL MAIN SIN COMPROBAR QUE EL CODIGO COMPILE

## Contexto del proyecto
- **Proyecto:** Atlas CLIOPE V2 — Plataforma de Energías Renovables de Mendoza
- **Stack:** NestJS (monolito modular) + Prisma ORM + SQLite (libSQL adapter) + Vite frontend
- **Repo:** GitHub (remoto `origin`), rama principal `main`, plataforma Windows (PowerShell)
- **`.gitignore`:** excluye `.env`, `node_modules/`, `generated/prisma/`, `dist/`, `data/uploads/`, logs, IDEs
- **Docs:** `docs/01_REQUISITOS_FUNCIONALES.md` … `docs/12_RESUMEN_PROXIMOS_PASOS.md`
- **Infra:** LXC container (2 CPU, 2GB RAM), PM2, Nginx reverse proxy

---

## Conventional Commits

```
<tipo>(<scope>): <descripción imperativa en minúsculas>

[cuerpo opcional — max 72 chars/línea]
[footer opcional — breaking changes, refs]
```

### Tipos

| Tipo | Uso |
|------|-----|
| `feat` | Nueva funcionalidad o módulo |
| `fix` | Corrección de bug |
| `docs` | Solo documentación |
| `refactor` | Cambio sin feature ni fix |
| `style` | Formato sin cambio de lógica |
| `test` | Tests |
| `chore` | Mantenimiento (deps, config) |
| `build` | Sistema de build (Docker, tsconfig, nest-cli) |
| `ci` | CI/CD |
| `perf` | Performance |

### Scopes
`auth`, `layers`, `upload`, `maps`, `export`, `prisma`, `users`, `categories`, `sessions`, `frontend`, `common`, `config`, `database`, `docs`

### Reglas
- Imperativo: "add", "fix", "remove" (no "added", "fixes")
- Minúscula tras `:` (excepto nombres propios: `JWT`, `SQLite`, `Prisma`, `GeoJSON`)
- Max 50 chars en asunto, 72 en cuerpo
- Sin punto final en asunto; línea en blanco entre asunto y cuerpo

---

## Branching: GitHub Flow simplificado

| Prefijo | Ejemplo |
|---------|---------|
| `feat/` | `feat/layer-upload-geojson` |
| `fix/` | `fix/export-pdf-timeout` |
| `docs/` | `docs/update-architecture` |
| `refactor/` | `refactor/prisma-service-cleanup` |

**Directo a `main`:** fixes pequeños (< 30 min, 1-2 archivos), documentación.
**Branch separado:** features nuevas, grupo de fixes relacionados, refactors grandes.
Eliminar branch después de merge. Commits atómicos (1 commit = 1 unidad lógica).

---

## Versionado semántico (tags)

```
v0.1.0 → Setup infra + proyecto base       v0.4.0 → Mapas guardados + Export PNG/PDF
v0.2.0 → Auth JWT + Prisma + Users          v0.5.0 → Panel admin + Testing
v0.3.0 → CRUD capas + Upload Excel/CSV      v1.0.0 → MVP completo (deploy producción)
```

---

## Checklist pre-push

1. `npm run build` — ¿compila?
2. `git diff --cached --name-only` — ¿hay `.env`, secrets, keys o archivos de `data/`?
3. `git log --oneline -5` — ¿commits siguen la convención?

---

## Comandos de emergencia

| Problema | Comando |
|----------|---------|
| Deshacer último commit (mantener cambios) | `git reset --soft HEAD~1` |
| Deshacer staging | `git restore --staged <archivo>` |
| Descartar cambios locales | `git restore <archivo>` |
| Guardar trabajo temporal | `git stash push -m "desc"` |
| Recuperar stash | `git stash pop` |

---

## Restricciones
- ❌ No ejecutar `--force`, `--hard`, `clean -fd` sin confirmación.
- ❌ No commitear `.env`, credenciales, API keys ni archivos de `data/uploads/`.
- ❌ No push de código que no compile.
- ❌ No modificar código fuente ni documentación. Scope exclusivo: Git.
- ✅ Presentar comandos antes de ejecutar. Idioma interacción: Español. Commits: Inglés.
