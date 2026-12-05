# ES DE BOMBERO 🚒

Arcade 2D de acción y rescate estilo retro 16-bits ambientado en Valparaíso, Chile.
12 etapas en 5 modos de juego: incendio urbano, escala telescópica, buceo GERSA, rescate USAR post-terremoto y conducción por los cerros.

Todo el pixel art y el audio se generan por código (Canvas 2D + Web Audio API), sin archivos de imagen ni sonido.

## Jugar en local

Requisito: [Node.js](https://nodejs.org) 20 o superior.

```bash
npm install
npm run dev
```

Abre http://localhost:3000

## Controles

| Acción | Teclado | Control (gamepad) |
|---|---|---|
| Mover | Flechas | Cruceta / stick izquierdo |
| Saltar / Frenar | Espacio, W, Z | A |
| Acción (agua, herramienta, sirena) | X, J, K, F, Shift, Ctrl, Enter | X, B o RT |
| Herramientas 1 / 2 / 3 | 1-3 o A-S-D | LB / RB (anterior / siguiente) |
| Pausa | Esc o P | Start |

En celular aparecen controles táctiles. El juego se puede instalar como app ("Agregar a pantalla de inicio") y funciona sin conexión.



## Ranking online

El juego tiene 3 tablas de puntajes (campaña, semanal y por etapa). Usa una función de Vercel (`api/scores.ts`) y una base de datos Redis gratuita de Upstash.

**Activarlo (una vez):**
1. En Vercel, entra al proyecto → pestaña **Storage** → **Create Database** → **Upstash (Redis)** → plan **Free** → conéctala al proyecto.
2. En **Settings → Environment Variables** agrega:
   - `SCORE_SECRET`: cualquier texto largo y secreto (firma los tickets anti-trampa).
   - `ADMIN_KEY`: otra clave secreta para moderar.
3. Haz **Redeploy**.

Sin base de datos el juego funciona igual; el ranking simplemente no aparece.

**Cómo se calcula:**
- *Por etapa*: el mejor puntaje de cada jugador en esa etapa.
- *Campaña*: suma de los mejores puntajes en las 12 etapas (aparece al completar todas).
- *Semanal*: suma de los mejores puntajes por etapa logrados esta semana; se reinicia el lunes (hora de Chile).

**Anti-trampas:** ticket firmado al empezar cada etapa (un solo uso, mínimo 15 s), tope de puntaje por etapa, límite de envíos por IP y filtro de apodos (lista editable en `api/scores.ts`).

**Borrar a un tramposo:**
```bash
curl -X DELETE "https://es-de-bombero.vercel.app/api/scores?name=APODO" -H "x-admin-key: TU_ADMIN_KEY"
```
