# Conferencias · Estadio La Granja (Curicó)

Modelo 3D conceptual (three.js), en `dist/index.html`. Para la versión offline: `node build-offline.cjs`.

- Orientación de arco a arco: el escenario va detrás del arco norte y el público hacia el sur. La cancha lleva unas 600 personas y se abren todas las tribunas; la curva norte queda cerrada.
- El escenario es Layher de 15,42 × 12,85 m (6 × 5 cuerpos) en 3 niveles:
  - Cuerpo 1 a 1,5 m: altar y sillones.
  - Cuerpos 2 y 3 a 2,0 m: director, orquesta de cuerdas, vientos y solistas.
  - Cuerpos 4 y 5 a 2,5 m: coro en gradas, batería, congas, teclados, guitarra y bajo.
- El Layher va en corchete completo, con estructura de 10 m: 3 torres frontales por lado (la Torre 1 es la esquina), 5 torres laterales por lado hacia atrás y 6 torres traseras de contra.
- Pantallas: una central de 12 × 5 m y dos laterales de 5 × 3 m (centradas en la cara de las Torres 2 y 3). Sin banner. Sin máquinas de efectos.
- Sistema de PA:
  - Principal: 8 + 8 IDEA EVO20-M.
  - Outfill: 5 + 5 EVO20-M hacia Andes y Marquesina.
  - Delay: 2 torres con 5 dB Technologies T8 cada una, a unos 58 m, torre de 7 m (x ±26 m, abiertas 33° hacia el sur de Andes y Marquesina y la galería sur, delay ≈ 180 ms).
  - Subs: 14.
- Iluminación:
  - 8 barras LED en el truss de contra.
  - 8 Beam de piso al fondo.
  - Truss cenital: 10 COB + 6 blinders, apuntando al fondo del escenario.
  - Truss frontal: 8 COB.
- `dist/scene.js` se generó con `conf-build/edit.py` a partir del modelo del Cordero Rauco y después se editó a mano: **editar `scene.js` directamente**.
