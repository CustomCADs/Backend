import { categoriesApi } from '@customcads/react-sdk';
import { Tool } from '@/types/tool';

export const fetch_categories: Tool = {
	name: 'fetch_categories',
	config: {
		title: 'Fetch Product categories',
		description:
			'Fetch the CustomCADs Product categories. Returns all categories.',
		annotations: { readOnlyHint: true },
	},
	callback: async () => {
		const { data: categories } = await categoriesApi.all();
		return {
			content: [
				{ type: 'text', text: JSON.stringify(categories, null, 2) },
			],
		};
	},
};
