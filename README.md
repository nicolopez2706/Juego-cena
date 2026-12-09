# 🎉 Juego de la cena · SERVELEC

Juego de votación en vivo para la cena de fin de año. Cada persona entra desde su celular, elige su nombre y vota a un compañero en cada pregunta. La tablet muestra el avance y revela los resultados en público.

- **Celulares:** `https://nicolopez2706.github.io/Juego-cena/`
- **Tablet (panel):** `https://nicolopez2706.github.io/Juego-cena/admin.html` (clave en `js/config.js`, por defecto `1111`)

## Preparación (una sola vez, ~10 minutos)

### 1. Cargar la lista de empleados
Editá `js/empleados.js` y reemplazá los nombres de ejemplo por los reales (un nombre por línea).
Las preguntas están en `js/preguntas.js`.

### 2. Crear la base de datos (Firebase, gratis)
Sirve para que los celulares y la tablet se vean en tiempo real.

1. Entrá a https://console.firebase.google.com con una cuenta de Google y creá un proyecto (sin Analytics).
2. En el menú: **Compilación → Realtime Database → Crear base de datos**. Elegí cualquier región y arrancá en **modo de prueba**.
3. En la pestaña **Reglas** pegá esto y publicá:
   ```json
   { "rules": { "cena": { ".read": true, ".write": true } } }
   ```
4. En **Configuración del proyecto (⚙️) → Tus apps → Web (`</>`)** registrá una app y copiá el objeto `firebaseConfig`.
5. Pegá esos valores en `js/config.js`, dentro de `FIREBASE` (lo importante es `databaseURL`).
6. Cambiá `ADMIN_PIN` por una clave tuya.

### 3. Publicar en GitHub Pages
En el repositorio: **Settings → Pages → Deploy from a branch → `main` / `(root)` → Save**. En un minuto queda online.

## Cómo se juega

1. En la tablet abrí `admin.html`, ingresá la clave y tocá ⛶ para pantalla completa. Se ve un **código QR**.
2. Cada persona escanea el QR, busca su nombre y toca **Soy …**. Aparecen en la tablet.
3. Tocá **Comenzar el juego**. En los celulares aparece la pregunta; cada uno toca a un compañero y confirma (puede cambiar su voto hasta que se cierre).
4. La tablet muestra cuántos ya votaron. Cuando estén todos, **Cerrar votación y ver resultados**.
5. **Revelar siguiente** muestra el ranking de abajo hacia arriba, con confeti para el primero. Después **Siguiente pregunta**.
6. Al final aparece el resumen con los ganadores de cada pregunta y los más votados de la noche.

El botón ⚙️ permite saltar a una pregunta, volver a la sala de espera o **reiniciar todo** (borra votos y jugadores). Conviene reiniciar antes de la cena, después de probar.

## Notas

- Nadie puede votarse a sí mismo. Quien no esté en la lista entra como invitado/a.
- Cada persona tiene un solo voto por pregunta (si cambia de celular y elige el mismo nombre, se mantiene su voto).
- La clave del panel es una barrera simple, pensada para un juego entre compañeros, no para datos sensibles.
- Sin Firebase configurado la app funciona en **modo local** (se ve un aviso amarillo): sirve para probar en un mismo navegador, pero no conecta celulares distintos.
- Probá todo el día anterior con 2 o 3 celulares y reiniciá antes de la cena.
