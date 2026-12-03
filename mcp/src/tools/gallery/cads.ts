import { z } from 'zod';
import { cadsApi } from '@customcads/react-sdk';
import { Tool } from '@/types/tool';
import { fetchFile } from '@/utils/file';
import { notify, openCad } from '@/utils/platform';

const inputSchema = {
	cadId: z.guid(),
	fileName: z.string(),
};
export const cad_download: Tool<typeof inputSchema> = {
	name: 'cad_download',
	config: {
		title: 'CAD Download',
		description:
			'Download a specific CAD from the CustomCADs gallery. Returns information about downloaded CAD.',
		inputSchema,
		annotations: { readOnlyHint: true },
	},
	callback: async ({ cadId: id, fileName }) => {
		const { data: file } = await cadsApi.downloadUrl({
			id,
			relationType: 'Product',
		});

		const { destination, extension, length } = await fetchFile({
			...file,
			name: fileName,
			persist: true,
		});
		notify(`${fileName}.${extension} saved to Downloads`);
		openCad(destination);

		return {
			content: [
				{
					type: 'text',
					text: `${length} bytes ${extension.toUpperCase()} file saved successfully!`,
				},
			],
		};
	},
};
