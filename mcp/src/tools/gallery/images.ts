import { z } from 'zod';
import { imagesApi } from '@customcads/react-sdk';
import { Tool } from '@/types/tool';
import { fetchFile } from '@/utils/file';
import { notify, openImage } from '@/utils/platform';

const inputSchema = {
	imageId: z.guid(),
	fileName: z.string(),
};
export const image_download: Tool<typeof inputSchema> = {
	name: 'image_download',
	config: {
		title: 'Image Download',
		description:
			'Download a specific Image from the CustomCADs gallery. Returns information about image.',
		inputSchema,
		annotations: { readOnlyHint: true },
	},
	callback: async ({ imageId: id, fileName }) => {
		const { data: file } = await imagesApi.downloadUrl({
			id,
			relationType: 'Product',
		});

		const { destination, length, extension } = await fetchFile({
			...file,
			name: fileName,
			persist: true,
		});
		notify(`${fileName}.${extension} saved to Downloads`);
		openImage(destination);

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
