# Spec: regla-foto-aprobada-carnet

## Requirements & Scenarios

### 1. Foto cargada sin aprobación administrativa
- **Given:** Un socio subió una foto (`socio.foto != ""`) pero todavía no fue aprobada (`socio.fotoAprobada == ""`).
- **When:** Visualiza su carnet en `/dashboard`.
- **Then:** El carnet **no renderiza** ninguna imagen `<img>` y muestra el indicador `"Foto pendiente de aprobación"`.

### 2. Foto aprobada visible en el carnet
- **Given:** Un socio posee una foto aprobada (`socio.fotoAprobada != ""`).
- **When:** Visualiza su carnet en `/dashboard`.
- **Then:** El carnet renderiza `<img :src="socio.fotoAprobada">` y mantiene ocultos los botones de carga/cámara hasta que el socio haga clic en la foto.

### 3. Cambio de foto preservando la foto aprobada anterior
- **Given:** Un socio ya tiene `socio.fotoAprobada` y sube o captura una foto nueva.
- **When:** Se completa la subida a Firebase Storage y se actualiza `socio.foto`.
- **Then:**
  - El archivo se almacena en una ruta versionada (`socios/{uid}/foto-{timestamp}.jpg`) sin sobrescribir el archivo de `fotoAprobada`.
  - `socio.fotoAprobada` no se modifica.
  - En el carnet sigue mostrándose la foto aprobada anterior (`socio.fotoAprobada`) junto con el aviso `"Nueva foto pendiente de aprobación"` hasta que un administrador la apruebe (o rechace).
