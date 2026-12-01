import { z } from 'zod';
import { productsApi } from '@customcads/react-sdk';
import { Tool } from '@/types/tool';

const inputSchema = {
	productId: z.guid(),
};
export const gallery_details: Tool<typeof inputSchema> = {
	name: 'gallery_details',
	config: {
		title: 'Product Details',
		description:
			'Query the CustomCADs gallery for a specific Product. Returns detailed information about Product.',
		inputSchema,
		annotations: { readOnlyHint: true },
	},
	callback: async ({ productId: id }) => {
		const { data: product } = await productsApi.gallery.single({
			id,
			viewed: false,
		});

		return {
			content: [{ type: 'text', text: JSON.stringify(product, null, 2) }],
		};
	},
};
