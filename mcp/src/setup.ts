import { join } from 'node:path';
import { config } from 'dotenv';
import { setBaseUrl } from '@customcads/react-sdk';
import { notify } from '@/utils/platform';

export const setupConfigs = () => {
	const envPath = join(import.meta.dirname, '..', '.env');
	const result = config({ path: envPath });
	console.error('dotenv path:', envPath, '| loaded:', !result.error);

	const baseUrl = process.env.BASE_URL;
	if (!baseUrl) {
		console.error('Missing CUSTOMCADS_BASE_URL');
		process.exit(1);
	}
	setBaseUrl(baseUrl);

	const mcpClient = process.env.MCP_CLIENT;
	if (mcpClient) notify(`CustomCADs tools connected to ${mcpClient}!`);
	else notify(`CustomCADs tools connected!`);
};
