# Social Network Backend

[![CI](https://github.com/Svatoslav4/Social_Network_Backend/actions/workflows/ci.yml/badge.svg)](https://github.com/Svatoslav4/Social_Network_Backend/actions)

Бекенд соціальної мережі: профілі та підписки, особисті чати в реальному часі й сторіс, що зникають через 24 години.

## Можливості

- **Авторизація:** реєстрація, вхід, короткі JWT access-токени та refresh-токени з ротацією. Можна вийти з однієї або з усіх сесій. Після 10 невдалих спроб вхід блокується на 15 хвилин.
- **Користувачі:** профіль, пошук, підписки, статус онлайн і час останнього візиту.
- **Чати:** особисті повідомлення через REST і WebSocket, позначки про прочитання, індикатор набору тексту.
- **Сторіс:** стрічка своїх сторіс і сторіс підписок, список переглядів для автора, автоматичне видалення через 24 години.

## Технології

NestJS 12, TypeScript, MongoDB (Mongoose), Redis (ioredis), Socket.IO, Swagger, Vitest.

Redis зберігає сесії, лічильники невдалих входів, статуси онлайн і перегляди сторіс.

## Запуск

Потрібні Node.js 24+, pnpm 12 і Docker (або власні MongoDB та Redis).

```bash
git clone https://github.com/Svatoslav4/Social_Network_Backend.git
cd Social_Network_Backend
pnpm install
docker compose up -d
cp .env.example .env
```

Згенеруйте секрет командою `openssl rand -hex 32`, запишіть його в `JWT_ACCESS_SECRET` у файлі `.env` і запустіть застосунок:

```bash
pnpm start:dev
```

API буде доступне на `http://localhost:3000/api`.

## Змінні середовища

| Змінна | Обов'язкова | Типове значення | Опис |
| --- | --- | --- | --- |
| `MONGO_URI` | так | | Адреса MongoDB |
| `REDIS_URL` | так | | Адреса Redis |
| `JWT_ACCESS_SECRET` | так | | Секрет для підпису access-токенів |
| `JWT_ACCESS_TTL` | ні | `15m` | Час життя access-токена |
| `REFRESH_TTL_DAYS` | ні | `30` | Час життя сесії в днях |
| `PORT` | ні | `3000` | Порт сервера |
| `CORS_ORIGIN` | ні | будь-яке джерело | Дозволені джерела для REST API через кому |
| `NODE_ENV` | ні | | Значення `production` вимикає Swagger |

## API

Повна документація всіх маршрутів є у Swagger:

- інтерфейс: `http://localhost:3000/api/docs`
- JSON: `http://localhost:3000/api/docs-json`

Усі маршрути, крім реєстрації, входу та оновлення токенів, потребують заголовка `Authorization: Bearer <accessToken>`.

### WebSocket

Клієнт Socket.IO передає access-токен під час підключення:

```ts
import { io } from 'socket.io-client';

const socket = io('http://localhost:3000', { auth: { token: accessToken } });

socket.on('message:new', (message) => console.log(message));
socket.emit('message:send', { chatId, text: 'Привіт!' });
```

| Подія від клієнта | Дані |
| --- | --- |
| `message:send` | `{ chatId, text?, mediaUrl? }` |
| `message:read` | `{ chatId }` |
| `typing` | `{ chatId }` |

| Подія від сервера | Дані |
| --- | --- |
| `message:new` | повідомлення |
| `message:read` | `{ chatId, userId }` |
| `typing` | `{ chatId, userId }` |
| `presence` | `{ userId, online }` |
| `error` | `{ message }`, якщо токен недійсний |

## Тести

```bash
pnpm test       # unit-тести
pnpm test:e2e   # інтеграційні тести
pnpm test:cov   # unit-тести з покриттям
```

Для інтеграційних тестів потрібен Redis на `localhost:6379`. Вони **очищають базу Redis №15**, тому не зберігайте в ній потрібних даних. MongoDB запускається тимчасова, у пам'яті: під час першого запуску завантажиться близько 90 МБ.

## Команди

| Команда | Дія |
| --- | --- |
| `pnpm start:dev` | Запуск із перезавантаженням після змін |
| `pnpm build` | Збірка в `dist/` |
| `pnpm start:prod` | Запуск зібраного застосунку |
| `pnpm lint` | Перевірка коду |
| `pnpm format` | Форматування коду |

## Структура

```text
src/
├── auth/      авторизація та сесії
├── users/     профілі, підписки, статус онлайн
├── chats/     чати: REST і WebSocket
├── stories/   сторіс
├── redis/     підключення до Redis
├── common/    спільні декоратори та pipes
├── swagger.ts налаштування документації
└── main.ts    точка входу
test/          інтеграційні тести
```
