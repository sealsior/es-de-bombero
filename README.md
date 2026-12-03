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

## Publicar

El proyecto es un sitio estático (Vite). En [Vercel](https://vercel.com): **Add New → Project**, importar este repositorio y presionar **Deploy** (Vercel detecta Vite solo).
Cada `git push` a `main` vuelve a publicar automáticamente.

Si la URL final no es `es-de-bombero.vercel.app`, actualiza las etiquetas `og:url`, `og:image` y `twitter:image` en `index.html`.

## Scripts

- `npm run dev`: servidor de desarrollo (puerto 3000)
- `npm run lint`: verificación de tipos (`tsc --noEmit`)
- `npm run build`: compilación de producción en `dist/`
- `npm run preview`: prueba local de la compilación
