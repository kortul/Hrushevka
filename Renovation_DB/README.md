# База знаний по ремонту Hrushevka

[**Открыть 3D-модель квартиры ↗**](https://raw.githack.com/kortul/Hrushevka/main/docs/index.html?mode=asbuilt)  
[Открыть отдельную базу знаний ремонта](https://raw.githack.com/kortul/Hrushevka/main/docs/database.html) · [Вкладка дизайн-проекта](https://raw.githack.com/kortul/Hrushevka/main/docs/index.html?mode=design)  
[Официальный адрес GitHub Pages](https://kortul.github.io/Hrushevka/) (после включения Pages в Settings → Pages → Source → GitHub Actions).

Рабочая база проекта: технические инструкции, замеры, материалы, сметы, предложения подрядчиков и решения по квартире.

## Содержание

- [PROJECT.md](PROJECT.md) — паспорт квартиры и известные ограничения.
- [knowledge/apartment/verified-measurements-2026-12-24.md](knowledge/apartment/verified-measurements-2026-12-24.md) — проверенные обмеры коридора, гостиной, дверей и выключателя у входа от 24.12.2026.
- [../docs/design/DESIGN_BRIEF.md](../docs/design/DESIGN_BRIEF.md) — отдельное техническое задание для дизайн-проекта Astra и координаты 3D-сцены.
- [AI_WORKFLOW.md](AI_WORKFLOW.md) — как использовать ИИ для планирования, исследований, расчётов, подрядчиков и ведения базы.
- [knowledge/ai/sketch-to-cad-workflow.md](knowledge/ai/sketch-to-cad-workflow.md) — анализ видео и процесс перехода от эскиза к проверяемой CAD-модели.
- [knowledge/ai/interactive-interior-design-reference.md](knowledge/ai/interactive-interior-design-reference.md) — референс по сценарному 3D-проектированию интерьера, проходам, перегородкам и мебели.
- [knowledge/modeling/3d-workflow.md](knowledge/modeling/3d-workflow.md) — где вести точную геометрию в OpenPlan3D, FreeCAD BIM и Blender.
- [knowledge/modeling/wall-area-selection.md](knowledge/modeling/wall-area-selection.md) — согласованные требования к выбору стороны стены, подсветке и расчёту чистой площади стены и комнаты.
- [knowledge/electric/switches.md](knowledge/electric/switches.md) — фото-референсы старых выключателей и список того, что нужно проверить.
- [.agents/skills/prompt-improver/SKILL.md](../.agents/skills/prompt-improver/SKILL.md) — правила создания коротких и эффективных промптов.
- [../AGENTS.md](../AGENTS.md) — краткие правила для AI-агентов, работающих с репозиторием.
- [knowledge/walls/concrete-painting.md](knowledge/walls/concrete-painting.md) — технология подготовки и покраски бетонных стен.
- [knowledge/appliances/refrigerator-lg-ga-b379seql.md](knowledge/appliances/refrigerator-lg-ga-b379seql.md) — заводские размеры холодильника LG GA-B379SEQL и замечание по регулируемым ножкам.
- [knowledge/kitchen/door-swing-review.md](knowledge/kitchen/door-swing-review.md) — петли, траектории, вынос и проверка пересечений фасадов пяти вариантов кухни и холодильника.
- [knowledge/kitchen/cabinet-kitchen.md](knowledge/kitchen/cabinet-kitchen.md) — схема кухни: каркасы Неврида, фасады EGGER через БАЗИС и отдельная обработка БАЗИС-КРОЙ.
- [knowledge/doors/lead-paint-inspection.md](knowledge/doors/lead-paint-inspection.md) — предупреждение о возможной свинцовой краске на дверях и порядок проверки; наличие свинца не подтверждено.
- [knowledge/finance/lemana-credit.md](knowledge/finance/lemana-credit.md) — кредитные программы и Яндекс Сплит в Лемана ПРО: категории покупок, пороги, сроки и ограничения.
- [data/knowledge.json](data/knowledge.json) — машиночитаемые знания со статусами проверки.
- [templates/room-measurements.csv](templates/room-measurements.csv) — шаблон обмеров.
- [templates/material-register.csv](templates/material-register.csv) — каталог материалов.
- [templates/work-estimate.csv](templates/work-estimate.csv) — смета работ и материалов.
- [templates/contractor-quotes.csv](templates/contractor-quotes.csv) — сравнение предложений подрядчиков.
- [sources/README.md](sources/README.md) — источники и правила проверки.

## Статусы знаний

| Статус | Значение |
|---|---|
| verified | Проверено по надёжному источнику или непосредственно на объекте |
| needs_check | Требуется проверка на объекте или дополнительный источник |
| manufacturer_specific | Применимо к конкретному продукту; нужен его техлист |
| estimate | Предварительный ориентир, не закупочная норма |
| rejected | Не использовать: утверждение слишком общее или неверное |

## Использование ИИ

ИИ применяется для анализа планов и файлов, проверки актуальных материалов, расчётов, сравнения смет, подготовки заданий подрядчикам и ведения документов. Подробный порядок, статусы достоверности и ограничения собраны в [AI_WORKFLOW.md](AI_WORKFLOW.md). Перед работой AI-агенты должны прочитать корневой [AGENTS.md](../AGENTS.md).

## Правила ведения

1. Размеры берутся из актуальной модели OpenPlan3D в `Plan_Measure/` и контрольных замеров, а не из визуализаций ИИ.
2. Разделять факты, предположения и предварительные расчёты; фиксировать источник и дату.
3. Техлист и инструкция производителя выбранной системы важнее усреднённой статьи.
4. В сметах разносить материалы, работу, доставку, расходники, запас и вывоз отходов.
5. Не считать картинки ИИ техническими чертежами или подтверждением безопасности.
6. Перед закупкой перепроверять цены, наличие, объёмы и актуальную версию техлиста.

## Приоритеты наполнения

1. Обмеры всех комнат, дверей, окон и полов.
2. Электрика: состояние проводки, щит, точки и нагрузки.
3. Подготовка стен и потолков.
4. Полы и состояние основания.
5. Ванная и кухня: гидроизоляция, сантехника и вентиляция.
6. Окна, двери, откосы и плинтусы.
7. Подробные сметы и закупочные ведомости.

## Безопасность

ИИ помогает готовить варианты, вопросы и расчёты. Он не заменяет обследование проводки, проверку газового оборудования, диагностику влажности и плесени, оценку несущих конструкций и приёмку инженерных работ специалистами.
