# Diseño y efectos interactivos

La identidad visual sigue el lenguaje de Zephyr Blows (https://zb.curris.site): fondo
ambiental de malla con grano, paneles de vidrio tipo «demo» con etiqueta en monoespaciada
y un escenario interactivo, título partido con contorno, carril de secciones, barra de
progreso, cajón de ajustes y avisos (toasts). Se adapta a MuZicBit con una paleta propia
de audio (Ámbar, Fósforo, Glaciar, Coral, Magenta, elegible en Ajustes) y contenido real
del proyecto, sin copiar sus secciones.

Los efectos viven en `assets/js/zb/` (kit Zephyr Blows, Apache-2.0, el mismo que usa la
UNR). Cada uno se carga con `import()` dinámico sólo cuando su sección se acerca.

| Código | Efecto | Dónde |
|---|---|---|
| módulo `ambient` | Fondo de malla animado (canvas a baja resolución) | Toda la página |
| módulo `hero-glyph` | Partículas que forman MZB / ecualizador / HI-RES / APK | Hero |
| módulo `cursor` | Cursor propio (sólo con ratón) | Toda la página |
| CU·06 | Proximidad | Formatos (MZ-02) |
| 3D·03 | Lente de refracción WebGL (`set()` para controles) | Panel 3D-03 |
| CD·01 + CD·07 | Inclinación 3D con capas de profundidad | Versión destacada |
| CD·09 | Panel expandible (FLIP) | «Ver archivos» de cada versión |
| TC·06 + CD·08 | Carrusel con inercia y tarjetas giratorias | Instalación |
| TC·05 | Mazo deslizable | Principios |
| TC·04 | Inclinación táctil con giroscopio opcional | Emblema |
| TC·08 | Campo multitáctil | Estado vacío del centro de descargas |
| TC·01 + TC·02 | Ripple y respuesta a la presión | Botones |

## Ajustes del visitante

El cajón de ajustes guarda en `localStorage` (`mzb:prefs`) el color de acento, el fondo
ambiental, el grano, el cursor, el modo ligero y la reducción de movimiento.

## Rendimiento en Android

- Un único bucle `requestAnimationFrame` que pausa efectos fuera de pantalla o con la
  pestaña oculta.
- `core/env.js`: `lite` (clase `html.lite`) se activa sola en equipos modestos
  (`hwLite`); `reduced` respeta `prefers-reduced-motion` y `html.reduce-motion`.
- En táctil: sin `backdrop-filter`, grano estático, sin cursor propio; el fondo ambiental
  se dibuja a baja resolución y a 20–40 fps; las partículas del hero dejan de repintar
  en reposo y en modo ligero no rotan solas.
- Paneles con `content-visibility: auto`.
- Dentro de tarjetas 3D el botón no cambia de escala al pulsar, para que el clic no se
  pierda.
