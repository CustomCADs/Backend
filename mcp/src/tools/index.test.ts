import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@customcads/react-sdk', () => ({
	productsApi: {
		gallery: {
			all: vi.fn(),
			single: vi.fn(),
		},
	},
	categoriesApi: { all: vi.fn() },
	tagsApi: { all: vi.fn() },
	materialsApi: { all: vi.fn() },
	cadsApi: { downloadUrl: vi.fn() },
	imagesApi: { downloadUrl: vi.fn() },
}));

vi.mock('@/utils/file', () => ({
	fetchFile: vi.fn(),
}));

vi.mock('@/utils/platform', () => ({
	notify: vi.fn(),
	openCad: vi.fn(),
	openImage: vi.fn(),
}));

import {
	cadsApi,
	categoriesApi,
	imagesApi,
	materialsApi,
	productsApi,
	tagsApi,
} from '@customcads/react-sdk';
import { fetchFile } from '@/utils/file';
import { notify, openCad, openImage } from '@/utils/platform';
import { tools } from './index';

const productId = '123e4567-e89b-12d3-a456-426614174000';

beforeEach(() => {
	vi.clearAllMocks();
});

describe('tools registry', () => {
	it('registers every gallery tool', () => {
		expect(tools.map(({ name }) => name)).toEqual([
			'gallery_search',
			'fetch_categories',
			'fetch_tags',
			'fetch_materials',
			'gallery_details',
			'cad_download',
			'image_download',
		]);
	});

	it('validates search and resource identifiers', () => {
		const search = tools.find(({ name }) => name === 'gallery_search')!;
		const details = tools.find(({ name }) => name === 'gallery_details')!;
		const cad = tools.find(({ name }) => name === 'cad_download')!;
		const image = tools.find(({ name }) => name === 'image_download')!;

		expect(search.config.inputSchema!.page.safeParse(0).success).toBe(
			false,
		);
		expect(search.config.inputSchema!.limit.safeParse(-1).success).toBe(
			false,
		);
		expect(search.config.inputSchema!.page.parse(undefined)).toBe(1);
		expect(search.config.inputSchema!.limit.parse(undefined)).toBe(12);
		expect(
			details.config.inputSchema!.productId.safeParse(productId).success,
		).toBe(true);
		expect(
			details.config.inputSchema!.productId.safeParse('not-a-guid')
				.success,
		).toBe(false);
		expect(
			cad.config.inputSchema!.fileName.safeParse('model').success,
		).toBe(true);
		expect(cad.config.inputSchema!.cadId.safeParse(productId).success).toBe(
			true,
		);
		expect(
			image.config.inputSchema!.imageId.safeParse(productId).success,
		).toBe(true);
	});
});

describe('gallery_search', () => {
	it('queries the requested page and returns the product results as JSON', async () => {
		const result = [{ id: productId, name: 'Model' }];
		vi.mocked(productsApi.gallery.all).mockResolvedValue({
			data: result,
		} as never);

		const response = await tools[0].callback(
			{ page: 2, limit: 6 },
			{} as never,
		);

		expect(productsApi.gallery.all).toHaveBeenCalledWith({
			page: 2,
			limit: 6,
		});
		expect(response.content).toEqual([
			{ type: 'text', text: JSON.stringify(result, null, 2) },
		]);
	});
});

describe.each([
	['fetch_categories', categoriesApi],
	['fetch_tags', tagsApi],
	['fetch_materials', materialsApi],
] as const)('%s', (name, api) => {
	it('fetches all values and serializes them as JSON', async () => {
		const values = [{ id: productId, name }];
		vi.mocked(api.all).mockResolvedValue({
			data: values,
		} as never);
		const tool = tools.find((candidate) => candidate.name === name)!;

		const response = await tool.callback({} as never, {} as never);

		expect(api.all).toHaveBeenCalledOnce();
		expect(response.content).toEqual([
			{ type: 'text', text: JSON.stringify(values, null, 2) },
		]);
	});
});

describe('gallery_details', () => {
	it('fetches a product without marking it as viewed', async () => {
		const product = { id: productId, name: 'Model details' };
		vi.mocked(productsApi.gallery.single).mockResolvedValue({
			data: product,
		} as never);
		const tool = tools.find(({ name }) => name === 'gallery_details')!;

		const response = await tool.callback({ productId }, {} as never);

		expect(productsApi.gallery.single).toHaveBeenCalledWith({
			id: productId,
			viewed: false,
		});
		expect(response.content).toEqual([
			{ type: 'text', text: JSON.stringify(product, null, 2) },
		]);
	});
});

describe.each([
	{
		name: 'cad_download',
		api: cadsApi,
		idKey: 'cadId',
		open: openCad,
		destination: '/downloads/model.glb',
		extension: 'glb',
	},
	{
		name: 'image_download',
		api: imagesApi,
		idKey: 'imageId',
		open: openImage,
		destination: '/downloads/render.png',
		extension: 'png',
	},
] as const)('$name', ({ name, api, idKey, open, destination, extension }) => {
	it('downloads, saves, notifies, opens the file, and returns its size', async () => {
		const file = {
			contentType:
				extension === 'png' ? 'image/png' : 'model/gltf-binary',
			presignedUrl: 'https://example.com/download',
		};
		vi.mocked(api.downloadUrl).mockResolvedValue({
			data: file,
		} as never);
		vi.mocked(fetchFile).mockResolvedValue({
			destination,
			extension,
			length: '2048',
			response: {} as Response,
		});
		const fileName = 'saved-model';
		const input = { [idKey]: productId, fileName };
		const tool = tools.find((candidate) => candidate.name === name)!;

		const response = await tool.callback(input, {} as never);

		expect(api.downloadUrl).toHaveBeenCalledWith({
			id: input[idKey],
			relationType: 'Product',
		});
		expect(fetchFile).toHaveBeenCalledWith({
			...file,
			name: fileName,
			persist: true,
		});
		expect(notify).toHaveBeenCalledWith(
			`${fileName}.${extension} saved to Downloads`,
		);
		expect(open).toHaveBeenCalledWith(destination);
		expect(response.content).toEqual([
			{
				type: 'text',
				text: `2048 bytes ${extension.toUpperCase()} file saved successfully!`,
			},
		]);

		if (idKey === 'cadId') {
			expect(openCad).toHaveBeenCalledOnce();
			expect(openImage).not.toHaveBeenCalled();
		} else {
			expect(openImage).toHaveBeenCalledOnce();
			expect(openCad).not.toHaveBeenCalled();
		}
	});
});
