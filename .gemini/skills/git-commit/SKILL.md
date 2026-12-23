---
name: git-commit
description: >
  Mensajes de commit con Conventional Commits y convenciones del repo carnetClubLosPinos (Vue 3 + Firebase).
  Trigger: Al preparar commit, amend, o cuando el usuario pide mensaje de commit o /commit.
---

# Commits Git (carnetClubLosPinos)

## Cuándo usar

- Redactar o revisar el mensaje de `git commit`
- Varios commits en una rama: un tema lógico por commit cuando sea posible
- Alineación con PR: el tipo de commit ayuda a etiquetar el PR (ver skill `branch-pr` en el equipo si aplica issue-first)

## Formato obligatorio (Conventional Commits)

```
^(build|chore|ci|docs|feat|fix|perf|refactor|revert|style|test)(\([a-z0-9\._-]+\))?!?: .+
```

**Forma:** `type(scope): descripción` o `type: descripción`

| Parte | Reglas |
|--------|--------|
| `type` | `feat`, `fix`, `refactor`, `docs`, `test`, `chore`, `perf`, `style`, `build`, `ci`, `revert` |
| `(scope)` | Opcional. Para este repo: `carnet`, `landing`, `firebase`, `pwa`, `cuotas`, `asistencia`, `ui`, `router`, `sdd`, etc. (minúsculas, sin espacios) |
| `!` | Opcional: cambio rompiente (`feat!`, `fix!`) |
| Descripción | Imperativo, breve, **sin punto final** en la primera línea; puede ir en español si el equipo lo usa (frase completa y clara) |

**Primera línea:** máx. ~72 caracteres si se puede.

## Ejemplos (repo)

```
feat(carnet): validar QR dinámico y estado de deuda en SocioDashboard
fix(firebase): corregir consulta de socio por DNI en RegistroSocioService
feat(pwa): cachear FotoAprobada para visualización offline del carnet
docs(sdd): actualizar especificación de categorización Rugby y Hockey
chore(deps): actualizar vite-plugin-pwa a 1.2.0
refactor(carnet): extraer cálculo de categoría a composable compartido
```

## Cuerpo del commit (opcional)

Si hace falta contexto, tras una línea en blanco:

- Qué cambió y por qué (oraciones completas)
- Referencias: `Refs #123` o `Closes #123` si el flujo de trabajo lo exige

## Qué evitar

- Mensajes vacíos o genéricos (`fix`, `update`, `cambios`)
- Mezclar varios temas no relacionados en un solo commit
- Listar decenas de archivos en el título; usar cuerpo o dejar que `git` muestre el diff

## Relación con otras skills

- **commit** (global): flujo operativo `/commit` (valida `verify-report.md`, actualiza `docs/release_notes_YYYY-MM-DD.md`, ejecuta `git add .`, `git commit` y `git push`).
- **branch-pr** (global): convención idéntica para PR; ramas `feat/...`, `fix/...`, etc.
- **OpenSpec / SDD**: si el commit cierra trabajo especificado, mencionar en cuerpo o en PR, no sustituir el mensaje del commit por el texto del spec.
