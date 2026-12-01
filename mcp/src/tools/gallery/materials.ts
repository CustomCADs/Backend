import { materialsApi } from '@customcads/react-sdk';
import { Tool } from '@/types/tool';

export const fetch_materials: Tool = {
	name: 'fetch_materials',
	config: {
		title: 'Fetch Product materials',
		description:
			'Fetch the CustomCADs Product materials. Returns all materials.',
		annotations: { readOnlyHint: true },
	},
	callback: async () => {
		const { data: materials } = await materialsApi.all();
		return {
			content: [
				{ type: 'text', text: JSON.stringify(materials, null, 2) },
			],
		};
	},
};
