---
name: reliz
description: Злиття гілки в main і випуск плагіна. Використовувати, коли власник каже «мерж», «зливай» або просить нову версію плагіна.
---
# Реліз

1. `npm run check` і `npm run test:validator` на гілці. Щось падає: зупинитись.
2. Злити лише після «так» власника: `git checkout main && git pull --ff-only && git merge --no-edit <гілка>`, ще раз `npm test`, `git push`.
3. Змінено `plugin/`: підняти `version` у `plugin/.claude-plugin/plugin.json`, рядок у `plugin/README.md`, `npm run plugin`. Файл `.plugin` надіслати власнику.
4. Програма: `dist/index.html` надіслати власнику як `maisternia.html`.
5. На GitHub CI (`.github/workflows/ci.yml`) має бути зеленим.
