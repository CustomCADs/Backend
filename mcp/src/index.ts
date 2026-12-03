import { setupConfigs } from './setup';
import { startServer } from './server';

setupConfigs();
await startServer();
console.error('CustomCADs MCP server running');
