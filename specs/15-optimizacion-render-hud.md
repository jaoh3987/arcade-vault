# SPEC 15 — Optimización de render en el HUD de GamePlayer

> **Estado:** Implementado
> **Depende de:** ninguno (optimización transversal, no depende de specs previas)
> **Fecha:** 2026-07-30
> **Objetivo:** Eliminar el re-render de 60/s en `game-player.tsx` causado por el countdown del disparo triple de Asteroides y consolidar los 5 `useState` de nivel (uno por juego) en un único estado, reduciendo el trabajo de reconciliación de React durante la partida sin cambiar ningún comportamiento visible de los 5 juegos.

---

## Scope

**In:**

- **Eliminar el re-render por frame del disparo triple** (`components/games/asteroids/asteroids-canvas.tsx` + `components/game-player.tsx`): el contador `tripleShot` deja de vivir en `useState`. Pasa a un `useRef<number>` actualizado por el callback `onTripleShotChange`, y el `<div className="v">{tripleShot.toFixed(1)}s</div>` se reemplaza por un nodo con `ref` cuyo `textContent` se actualiza imperativamente en el callback — sin invocar `setState`, sin re-render de React.
  - Ese mismo callback controla la visibilidad del bloque HUD "Disparo triple" (hoy condicionado por `tripleShot > 0` en JSX) alternando una clase CSS (`display`) sobre el nodo en vez de desmontar/montar vía JSX.
- **Consolidar los 5 `useState` de nivel** (`asteroidesLevel`, `caidaLevel`, `bloqueBusterLevel`, `serpentinaLevel`, `froggerLevel`) en un único `const [level, setLevel] = useState(1)`, usado por los 5 callbacks `onLevelChange` vía el mismo setter. Se elimina el bloque de ternarios que hoy elige cuál de los 5 mostrar.
- Verificación manual jugando Asteroides con el power-up de disparo triple activo (confirmar que el número sigue contando regresivamente en pantalla) y una partida en cualquier otro juego confirmando que el nivel sigue actualizándose en el HUD.
- Medir con el profiler de React DevTools (o Performance de Chrome) que, durante el disparo triple activo, `GamePlayer` deja de re-renderizar en cada frame.

**Fuera de alcance:**

- Los `useState` restantes de `game-player.tsx` (`score`, `lives`, `paused`, `over`, `customName`, `saved`): no se ha identificado que cambien con la frecuencia de `tripleShot`, y consolidarlos no tiene el mismo respaldo de un hallazgo concreto. Si aparece evidencia de que también generan jank, es una spec aparte.
- Cambios dentro de los `engine.ts` de los 5 juegos (bucle de física, generación de entidades, colisiones) — el hallazgo de esta spec está en la capa `game-player.tsx`/`asteroids-canvas.tsx`, no en los motores.
- Búsqueda de memory leaks reales (heap que no baja tras GC) — se descartó: el crecimiento observado es diente de sierra normal de renders frecuentes, y se resuelve como efecto colateral de este mismo fix.
- Los otros 4 juegos no tienen ningún callback por-frame hacia React (confirmado por grep) — no requieren cambios de este tipo.
- Cualquier cambio visual del HUD (textos, layout, estilos) más allá de lo estrictamente necesario para que el contador se actualice sin re-render.

---

## Data model

Este spec no introduce estructuras de datos nuevas ni tablas — solo cambia dónde vive el estado dentro de `game-player.tsx`:

```tsx
// Antes:
const [tripleShot, setTripleShot] = useState(0);
const [asteroidesLevel, setAsteroidesLevel] = useState(1);
const [caidaLevel, setCaidaLevel] = useState(1);
const [bloqueBusterLevel, setBloqueBusterLevel] = useState(1);
const [serpentinaLevel, setSerpentinaLevel] = useState(1);
const [froggerLevel, setFroggerLevel] = useState(1);

// Después:
const tripleShotRef = useRef(0);
const tripleShotElRef = useRef<HTMLDivElement>(null);
const [level, setLevel] = useState(1);
```

Los 5 callbacks `onLevelChange` (uno por juego, en `asteroidsCallbacks`/`tetrisCallbacks`/`arkanoidCallbacks`/`snakeCallbacks`/`froggerCallbacks`) pasan de `setAsteroidesLevel` (etc.) a `setLevel`, todos apuntando al mismo setter.

`onTripleShotChange` dentro de `asteroidsCallbacks` deja de llamar a un setter de React:

```tsx
onTripleShotChange: (secondsLeft) => {
  tripleShotRef.current = secondsLeft;
  const el = tripleShotElRef.current;
  if (!el) return;
  el.style.display = secondsLeft > 0 ? "" : "none";
  if (secondsLeft > 0) el.textContent = `${secondsLeft.toFixed(1)}s`;
};
```

El bloque JSX del HUD de disparo triple se vuelve incondicional en el árbol (siempre montado, oculto vía `style.display`) para poder llevar la ref al nodo:

```tsx
{
  isAsteroides && (
    <div className="hud-stat" ref={tripleShotElRef} style={{ display: "none" }}>
      <div className="l">Disparo triple</div>
      <div className="v" style={{ color: "var(--cyan)" }} />
    </div>
  );
}
```

---

## Implementation plan

1. **Consolidar los 5 `useState` de nivel en uno solo** (`components/game-player.tsx`): reemplazar `asteroidesLevel`/`caidaLevel`/`bloqueBusterLevel`/`serpentinaLevel`/`froggerLevel` por un único `const [level, setLevel] = useState(1)`; actualizar los 5 objetos de callbacks (`asteroidsCallbacks.onLevelChange`, etc.) para que todos usen `setLevel`; eliminar el bloque de ternarios que elegía cuál mostrar.
   Verificación: jugar una partida en cada uno de los 5 juegos y confirmar que el HUD "Nivel" sigue subiendo correctamente al pasar de nivel.

2. **Mover `tripleShot` de `useState` a `useRef` + nodo DOM directo** (`components/game-player.tsx`): declarar `tripleShotRef` y `tripleShotElRef`; reescribir `onTripleShotChange` dentro de `asteroidsCallbacks` para escribir en el ref y actualizar `textContent`/`style.display` del nodo en vez de llamar a un setter; volver incondicional el bloque JSX del HUD "Disparo triple" (siempre montado, oculto por CSS) y colocarle la ref.
   Verificación: en Asteroides, recoger el power-up de disparo triple y confirmar visualmente que el contador sigue apareciendo y descontando en tiempo real, y que desaparece al llegar a 0.

3. **Confirmar ausencia de re-render por frame con React DevTools Profiler**: grabar un perfil de ~5s con el disparo triple activo y confirmar que `GamePlayer` no aparece en la lista de renders durante ese intervalo (solo el commit inicial al activar/desactivar el power-up, si acaso).
   Verificación: el profiler no muestra commits de `GamePlayer` mientras el contador desciende en pantalla.

4. **Verificación final**: partida completa en los 5 juegos sin regresiones de HUD (score, vidas, nivel, líneas, disparo triple); `npm run build` y `npm run lint` sin errores.

---

## Acceptance criteria

- [ ] `game-player.tsx` ya no declara `asteroidesLevel`, `caidaLevel`, `bloqueBusterLevel`, `serpentinaLevel` ni `froggerLevel` — existe un único `level` (`useState`) usado por los 5 juegos.
- [ ] El HUD "Nivel" sigue mostrando el nivel correcto al jugar Asteroides, Caída, Bloque Buster, Serpentina y Frogger, sin regresión de comportamiento.
- [ ] `tripleShot` ya no es un `useState` en `game-player.tsx` — es un `useRef<number>`, y el nodo DOM que lo muestra se actualiza vía `ref` + `textContent`/`style.display`, no vía JSX condicionado por estado de React.
- [ ] Al activar el disparo triple en Asteroides, el contador sigue visible y descontando en tiempo real (~10 Hz de percepción visual mínima), y desaparece al llegar a 0.
- [ ] Con React DevTools Profiler grabando ~5s con el disparo triple activo, `GamePlayer` no registra commits durante ese intervalo (salvo el commit puntual de activación/desactivación del bloque HUD, si lo hubiera).
- [ ] Ningún otro `useState` de `game-player.tsx` (`score`, `lives`, `paused`, `over`, `customName`, `saved`) cambia de comportamiento ni de tipo.
- [ ] Ningún `engine.ts` de los 5 juegos se modifica.
- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] Partida completa jugable de principio a fin en los 5 juegos sin regresiones visuales ni funcionales en el HUD.

---

## Decisions

- **Sí: usar `useRef` + escritura directa al DOM para `tripleShot`**, en vez de `useState` con throttle (p. ej. redondear a 1 decimal y solo llamar `setState` si cambia). El throttle seguiría generando ~10 re-renders/s de todo el árbol de `GamePlayer`; escribir directo al nodo saca el contador por completo del ciclo de reconciliación de React, que es lo que pide el usuario ("usa useref y evita re-render").
- **Sí: volver incondicional el bloque JSX del HUD de disparo triple** (oculto por CSS en vez de no montado), para poder mantener una `ref` estable hacia el nodo sin depender de que React lo monte/desmonte según estado.
- **Sí: consolidar los 5 `useState` de nivel en uno solo** — solo un juego está montado a la vez por ruta (`game.id` es fijo durante la vida del componente), así que nunca hay colisión entre los 5 valores; son mutuamente excluyentes por diseño.
- **No: tocar `score`, `lives`, `paused`, `over`, `customName`, `saved`** — no hay evidencia (ni por grep ni por revisión de los 5 `engine.ts`) de que cambien con más frecuencia que "una vez por evento de juego" (perder una vida, sumar puntos, pausar). El único callback confirmado por-frame es `onTripleShotChange` en Asteroides.
- **No: modificar los `engine.ts`** — el problema está en cómo `game-player.tsx` reacciona al callback, no en la frecuencia con la que el motor lo emite (emitirlo cada frame es razonable para un contador preciso; el error fue conectarlo a `useState`).
- **No: buscar memory leaks reales** — el usuario confirmó que el crecimiento observado en DevTools es la curva en diente de sierra normal de renders frecuentes (sube y baja con cada GC), no un heap que persiste tras GC forzado. Se espera que este mismo fix reduzca la amplitud de esa curva al eliminar 60 renders/s durante el power-up.
