# DESIGN SYSTEM — AMK SKILLHUB × NYVOR · «Калибр» (с декабря 2026)

> Действующая система. Разделы ниже («Visual Identity» и далее) — история прежних тем.

## Концепция
Платформа — точный инструмент мастера. Графит и бумага, **один** сигнальный цвет, тонкие линии-«риски»
и шкала из 100 делений (5 специальностей × 20 уроков) как главный геометрический мотив.
Меньше элементов — больше характера: без свечений, градиентных заливок и тяжёлых теней.

## Файлы
- `css/nyvor.css` — токены, типографика, компоненты, мост для старых классов (calm/academy/Tailwind). Подключается **последним** на всех страницах, после `calm.css` и `mobile.css`.
- `js/nyvor-ui.js` (defer) — скользящая риска в меню, состояние шапки при прокрутке, появление блоков, шкала специальностей на главной.
- Шрифты Google Fonts: **Unbounded** 400–600 (h1/h2, цифры), **Onest** 400–700 (текст, интерфейс), **JetBrains Mono** 400–500 (индексы, метки).
- При изменении CSS/JS поднимать `?v=` во всех `*.html`.

## Токены (`--nv-*`)
| Токен | Тёмная (`neon`) | Светлая (`light`) |
|---|---|---|
| `--nv-bg` / `--nv-surface` | `#0D0E10` / `#16171B` | `#F3F1EC` / `#FBFAF7` |
| `--nv-ink` / `--nv-muted` | `#EDEBE7` / `#8D8A84` | `#16150F` / `#6B675E` |
| `--nv-line` / `--nv-line-2` | 8% / 16% чернил | 10% / 20% чернил |
| `--nv-accent` (сигнал) | `#FF6A2B`, текст на нём `#120B07` | `#C7451A`, текст на нём `#FFFFFF` |
| `--nv-ok` / `--nv-warn` / `--nv-err` | `#4CC38A` / `#F0B341` / `#F0605A` | `#17865A` / `#A86A00` / `#C8372F` |

Цвета специальностей (`--nv-sp-it`, `-graphic`, `-elec`, `-hvac`, `-mech`) — только для маленьких меток.
Старые переменные (`--bg`, `--accent`, `--workshop-*`, `--accent-primary` …) мостом указывают на новые токены.

- Отступы: шаг 4px (`--nv-s1`…`--nv-s9`). Радиусы: 4 / 8 / 12 / 18 / pill.
- Шрифтовая шкала fluid: `--nv-fs-hero`, `--nv-fs-h1`, `--nv-fs-h2`; метки — моно 0.72rem, капс, трекинг 0.12em.
- Движение: `--nv-ease-out` (0.16, 1, 0.3, 1), 140 / 240 / 520 ms. Всё отключается при `prefers-reduced-motion`.

## Компоненты
- **Кнопки:** главная — pill сигнального цвета; вторичная — тонкая обводка, при наведении обводка чернилами; стрелка `.nv-arrow` сдвигается на 4px.
- **Навигация:** скользящая риска под активным/наведённым пунктом; на телефоне — крупный список-указатель.
- **Карточки:** поверхность + линия 1px, радиус 18px; подпись системы — «калибровочные уголки» в углах при наведении (рисуются фоном, без псевдоэлементов).
- **Формы:** поля 46px, радиус 12px, фокус — сигнальная обводка + мягкое кольцо 3px.
- **Надзаголовок `.eyebrow`:** моно-метка с риской слева; под шапкой раздела — линейка-риски.
- **Главная:** Hero со шкалой (наведение на сектор показывает специальность, стрелка поворачивается), строка характеристик, указатель специальностей `.nv-index`.
- **Плотные экраны** (страницы с боковой панелью, плеер урока): h2 и ниже — Onest, Unbounded только в h1.
- Тренажёры, редактор кода и 3D-сцены остаются тёмными намеренно.

# DESIGN SYSTEM — AMK SKILLHUB × NYVOR

## 1. Visual Identity & Co-Branding
- **Co-Brand**: `AMK SkillHub × NyVor` (`NV`)
- **Typography**:
  - Display: `Bebas Neue` / `Oswald` (Cyrillic/Kazakh support, locally hosted WOFF2)
  - UI & Body: `Inter` 400/700 (locally hosted WOFF2)
  - Code & Telemetry: `JetBrains Mono` / monospace
- **3 Synchronized Themes**:
  1. `neon` (Default Cyber-Engineering Dark): `--bg: #070B14`, `--surface: rgba(15, 23, 42, 0.84)`, `--ink: #F1F5F9`, `--accent: #38BDF8`
  2. `graphite` (Industrial Workshop Dark): `--bg: #181A20`, `--surface: rgba(34, 37, 46, 0.9)`, `--ink: #F3F4F6`, `--accent: #C6FF3D`
  3. `light` (High-Contrast Daylight): `--bg: #F3F6FC`, `--surface: #FFFFFF`, `--ink: #0F172A`, `--accent: #2563EB`
- **Accessibility & Touch Targets**:
  - Minimum interactive pill/button height: `>= 26px` for compact header controls, `>= 36px` for primary CTAs.
  - Contrast ratio: `>= 4.5:1` for body text and form labels across all 3 themes.
