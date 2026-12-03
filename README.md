# OTER — Intergalactic 3D Scrollytelling

Интерактивный 3D-веб-сайт (scrollytelling) на **Vite + TypeScript + Three.js + GSAP ScrollTrigger**.

## Структура

```
src/
  main.ts             — точка входа, RAF-цикл, hover-рейкаст мини-игр
  scene.ts            — рендерер (ACESFilmic), EffectComposer + UnrealBloom, звёзды, туманность
  shaders.ts          — GLSL: шум Симплекса, плазма Солнца, атмосферы, кольца, warp-стрики
  planets.ts          — Солнце, пояс астероидов (InstancedMesh), газовый гигант, планета-хаб, хаб-объекты
  ship.ts             — летающая тарелка (хром / стекло / неон)
  scrollAnimation.ts  — таймлайн ScrollTrigger, кейфреймы камеры и корабля, тряска, вспышка
  style.css           — HTML-слой: Y2K liquid chrome заголовок, подсказки, тултипы
```

## Запуск

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # прод-сборка в dist/
npm run preview
```

## Сценарий скролла (0–100%)

| Прогресс | Этап |
|----------|------|
| 0–15% | Внутри ядра Солнца: кипящая плазма (GLSL simplex), тарелка в центре с покачиванием, обзор мышью (OrbitControls), заголовок TITLE |
| 15–30% | Плазма расступается, появление тарелки, камера садится за штурвал |
| 30–60% | Вылет из Солнца со вспышкой, гиперпрыжок, пояс астероидов, газовый гигант с кольцами |
| 60–85% | Подлёт к планете-хабу, вход в атмосферу (тряска), посадка |
| 85–100% | Облёт тарелки, панорама поверхности, 3 хром-заглушки мини-игр с ховер-деформацией |

## Деплой на Cloudflare Pages

Вариант через Git (рекомендуется): в Cloudflare Dashboard → Workers & Pages → создать Pages-проект,
привязать репозиторий: build command `npm run build`, output directory `dist`.

Либо через Wrangler:

```bash
npx wrangler pages deploy dist
```

`wrangler.toml` уже настроен (`pages_build_output_dir = "dist"`).
