# NOVA Shop — Mini Shop API

Демо-проєкт: REST API інтернет-магазину на Node.js + TypeScript + Express + SQLite,
з простою вітриною на HTML/CSS/JS. Зроблено як портфоліо-кейс для фріланс-профілю.

## Можливості

- Каталог товарів (`GET /api/products`, `GET /api/products/:id`)
- Оформлення замовлення з перевіркою наявності на складі (`POST /api/orders`)
- Адмін-логін по JWT (`POST /api/auth/login`) + захищені роути створення/редагування товару
- Інтерактивна документація Swagger на `/api/docs`
- Вітрина: каталог, кошик, оформлення замовлення — `public/`
- Автотести на ключову логіку (Jest + Supertest)

## Стек

Node.js, TypeScript, Express, better-sqlite3, JWT, Swagger, Jest.

## Запуск локально

```bash
npm install
cp .env.example .env   # за потреби відредагувати ADMIN_USERNAME/ADMIN_PASSWORD/JWT_SECRET
npm run dev             # http://localhost:3000
```

Відкрити вітрину: http://localhost:3000
Swagger-документація: http://localhost:3000/api/docs

## Тести

```bash
npm test
```

## Продакшн-збірка

```bash
npm run build
npm start
```

## Деплой на Render.com

1. Запушити репозиторій на GitHub.
2. На Render: New → Blueprint → вказати репозиторій (підхопить `render.yaml`).
3. Задати змінну середовища `ADMIN_PASSWORD` вручну в дашборді Render (позначена `sync: false`, тому не зберігається в репозиторії).
4. Render видасть публічний URL на кшталт `https://mini-shop-api-xxxx.onrender.com`.

Примітка: на безкоштовному тарифі Render диск ефемерний — SQLite-файл і будь-які
дані (замовлення, додані вручну товари) скидаються при кожному передеплої/рестарті
контейнера. Демо-каталог автоматично пересіюється при старті, якщо БД порожня.
