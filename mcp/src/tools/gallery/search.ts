import { z } from 'zod';
import { productsApi } from '@customcads/react-sdk';
import { Tool } from '@/types/tool';

const inputSchema = {
	page: z.number().int().min(1).default(1),
	limit: z.number().int().min(1).default(12),
};
export const gallery_search: Tool<typeof inputSchema> = {
	name: 'gallery_search',
	config: {
		title: 'Search Products',
		description:
			'Search the CustomCADs gallery for Products. Returns one page of results.',
		inputSchema,
		annotations: { readOnlyHint: true },
	},
	callback: async ({ page, limit }) => {
		const { data: result } = await productsApi.gallery.all({ page, limit });
		return {
			content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
		};
	},
};
