import { tagsApi } from '@customcads/react-sdk';
import { Tool } from '@/types/tool';

export const fetch_tags: Tool = {
	name: 'fetch_tags',
	config: {
		title: 'Fetch Product tags',
		description:
			'Fetch the CustomCADs Product tags. Returns all tags.',
		annotations: { readOnlyHint: true },
	},
	callback: async () => {
		const { data: tags } = await tagsApi.all();
		return {
			content: [
				{ type: 'text', text: JSON.stringify(tags, null, 2) },
			],
		};
	},
};
