# RuLit – Vyse TV Novels (API backend)

Този проект предоставя API за каталог, информация за книга, списък с глави и текст на глава от RuLit.me. Той е основата за интеграция като източник в раздел **Novels**.

## Важно за интеграцията с Vyse TV

Това ZIP съдържа работещ backend/API, а не готов инсталиращ се Vyse TV plugin пакет. Публичната информация, с която разполагаме, не описва стабилен външен API/SDK за добавяне на Novel source plugin. Не е коректно да представяме Stremio `manifest.json` като съвместим с Vyse Novels — това са различни интерфейси.

За да се направи последната стъпка (източникът да се появи в **Sources** и да отваря текста в четеца), е необходим точният формат на plugin-а, който използва твоята версия на Vyse TV. Не качвай този API URL като `plugins.min.json`, преди да бъде направен адаптерът към този формат.

## Стартиране на Windows

1. Инсталирай Node.js 20 или по-нова версия.
2. Разархивирай проекта.
3. Отвори Command Prompt/PowerShell в папката на проекта.
4. Изпълни:

```bash
npm install
npm start
```

По подразбиране API-то слуша на `http://localhost:7000`.

## API адреси

- `GET /health` – проверка.
- `GET /api/catalog?search=крал&page=1` – каталог и търсене.
- `GET /api/book?url=<RuLit download URL>` – описание и глави.
- `GET /api/chapter?url=<RuLit read URL>` – текст на глава.

Примерни URL адреси за тестване:

```text
http://localhost:7000/api/book?url=https%3A%2F%2Fwww.rulit.me%2Fbooks%2Fkorolevskij-perepoloh-chast-1-download-1163762.html

http://localhost:7000/api/chapter?url=https%3A%2F%2Fwww.rulit.me%2Fbooks%2Fkorolevskij-perepoloh-chast-1-read-1163762-1.html
```

## Публикуване

Можеш да качиш цялата папка в GitHub. За реална употреба на друг компютър/телевизор API-то трябва да бъде хостнато на достъпен HTTPS адрес. `localhost` работи само на устройството, на което е стартиран сървърът.

## Бележки

- API-то приема само HTTPS адреси от `rulit.me`/`www.rulit.me`.
- Не изтегля и не препредава аудиофайлове.
- Използвай услугата в съответствие с условията на сайта и приложимото право.
- RuLit може да промени HTML структурата си; при такава промяна селекторите за извличане може да се наложи да бъдат актуализирани.
