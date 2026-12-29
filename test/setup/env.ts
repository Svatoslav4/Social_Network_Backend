import { inject } from 'vitest';

process.env.MONGO_URI = inject('mongoUri');
