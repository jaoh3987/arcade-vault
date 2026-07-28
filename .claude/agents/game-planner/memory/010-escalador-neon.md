---
candidato: escalador-neon
titulo: ESCALADOR NEÓN
categoria: ARCADE
fecha: 2026-07-27
estado: propuesto
---

**Propuesta:** Basado en Donkey Kong (Nintendo, 1981). Subir plataformas inclinadas por escaleras
esquivando barriles/proyectiles rodantes que caen desde arriba; rescatar un objetivo en la
plataforma superior para completar nivel.

**Encaje:** llena hueco real de "plataformas verticales con física de salto/gravedad + patrón
repetido de obstáculos", mecánica que hoy no tiene ningún juego del catálogo (los 4 actuales son:
disparo inercial, caída de piezas, rebote de bola, crecimiento en rejilla). Es el que más difiere
estructuralmente de los 4 juegos existentes (único con plataformas + gravedad + escaleras).

**Scoring:** 100 pts por saltar un barril, 300 pts por destruirlo con martillo, vida extra a los
7.000 pts, bonus decreciente por completar pantalla a tiempo — encaja perfectamente con leaderboard
de puntuación única creciente.

**Viabilidad:** alta pero no trivial — requiere colisión plataforma-por-plataforma, generador de
barriles con trayectoria por escaleras/rampas, y estado de "escalera activa" bajo el jugador. Más
complejo que los 4 juegos actuales pero sin librerías externas.

**Mock previo:** no existía como entrada mock antes de spec 11. Sin cover art reservada, requeriría
clase `.cover-*` nueva.

**Veredicto del usuario:** pendiente (listado como una de 20 opciones en esta sesión).
