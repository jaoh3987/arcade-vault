---
candidato: piramide-saltos
titulo: PIRÁMIDE DE SALTOS
categoria: ARCADE
fecha: 2026-07-27
estado: propuesto
---

**Propuesta:** Basado en Q*bert (Gottlieb, 1982). Saltar en diagonal sobre una pirámide de cubos
isométrica cambiando su color al pisar, esquivando enemigos que persiguen (Coily) y usando discos
flotantes para escapar de bordes.

**Encaje:** mecánica de salto/rejilla isométrica distinta a todo lo existente, pero requiere
proyección isométrica en canvas 2D (más trabajo de renderizado que los juegos actuales, que son
todos ortogonales).

**Scoring:** 25 pts por cambiar cubo al color correcto, 15 pts por cambio "neutro", 300 pts por
atrapar a Sam/Slick, 500 pts por hacer caer a Coily del borde.

**Viabilidad:** media — la lógica de reglas de color por nivel (a veces 1 hop, a veces 2-3 con
reversión) añade complejidad de diseño de niveles no trivial para un porteo directo.

**Mock previo:** no existía como entrada mock antes de spec 11. Sin cover art reservada.

**Veredicto del usuario:** pendiente (listado como una de 20 opciones en esta sesión).
