---
candidato: pinball-vacio
titulo: PINBALL DEL VACÍO
categoria: ARCADE
fecha: 2026-07-27
estado: propuesto
---

**Propuesta:** Pinball simplificado de una sola mesa fija: dos flippers controlados por teclas,
bola con física de rebote (gravedad + colisión contra bumpers/paredes), puntuación por bumper
golpeado y combos; partida termina cuando la bola cae por el drain sin flipper que la salve.

**Encaje temático:** fuerte (estética neón/luces de pinball encaja muy bien), pero es el candidato
de **mayor coste y riesgo técnico** de los 20: requiere física de colisión bola-flipper con ángulos
variables (rotación de flippers en tiempo real), muy distinto de la física simple de rebote ya
usada en `bloque-buster` (paleta horizontal fija).

**Viabilidad:** media-baja para un porteo sin librerías — es fácilmente el más complejo de
implementar bien (sensación de "peso"/timing de flippers es difícil de lograr con canvas puro).

**Mock previo:** no existía como entrada mock antes de spec 11. Sin cover art reservada.

**Veredicto del usuario:** pendiente (listado como una de 20 opciones en esta sesión; el de mayor
coste/riesgo del lote).
