import serverless from 'serverless-http';
import { createApiApp } from '../../server/createApiApp';

const app = createApiApp();

export const handler = serverless(app);
