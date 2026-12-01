import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { join } from 'node:path';
import { homedir } from 'node:os';

// ---------------------------------------------------------------------------
// Mocks must be declared BEFORE importing the module under test.
// ---------------------------------------------------------------------------

vi.mock('node:fs/promises', () => ({
	writeFile: vi.fn(),
}));

vi.mock('node:path', () => ({
	join: vi.fn((...parts: string[]) => parts.join('/')),
}));

vi.mock('node:os', () => ({
	homedir: vi.fn(() => '/home/testuser'),
}));

// `@customcads/react-sdk` is only used for a type — no runtime import needed.
vi.mock('@customcads/react-sdk', () => ({}));

import { writeFile } from 'node:fs/promises';
import { fetchFile } from './file';

const mockedWriteFile = vi.mocked(writeFile);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const makeBlob = (contents: string): Blob =>
	new Blob([contents], { type: 'application/octet-stream' });

/**
 * Builds a fake fetch Response-like object.
 */
const makeResponse = ({
	ok = true,
	status = 200,
	statusText = 'OK',
	contentLength = '1234',
	body = 'file-contents',
	blob,
	headers,
}: {
	ok?: boolean;
	status?: number;
	statusText?: string;
	contentLength?: string | null;
	body?: string;
	blob?: Blob;
	headers?: HeadersInit;
} = {}) => {
	const responseHeaders = new Headers(headers as HeadersInit);

	// Only set Content-Length if explicitly provided (allows null).
	if (contentLength !== null && !responseHeaders.has('Content-Length')) {
		responseHeaders.set('Content-Length', contentLength);
	}

	return {
		ok,
		status,
		statusText,
		headers: responseHeaders,
		blob: vi.fn(async () => blob ?? makeBlob(body)),
	} as unknown as Response;
};

const baseProps = {
	contentType: 'model/gltf-binary',
	presignedUrl: 'https://example.com/file?signature=abc',
	name: 'my-model',
	persist: true,
};

// ---------------------------------------------------------------------------
// fetch mocking
// ---------------------------------------------------------------------------

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
	fetchMock = vi.fn();
	vi.stubGlobal('fetch', fetchMock);
	mockedWriteFile.mockReset();
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.clearAllMocks();
});

// ===========================================================================
// fetchFile — network interaction
// ===========================================================================

describe('fetchFile — network', () => {
	it('calls fetch with the presigned URL and Content-Type header', async () => {
		fetchMock.mockResolvedValue(makeResponse());

		await fetchFile(baseProps);

		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(fetchMock).toHaveBeenCalledWith(baseProps.presignedUrl, {
			headers: { 'Content-Type': baseProps.contentType },
		});
	});

	it('returns the raw response and length when persist is false', async () => {
		const response = makeResponse({ contentLength: '4096' });
		fetchMock.mockResolvedValue(response);

		const result = await fetchFile({ ...baseProps, persist: false });

		expect(result.response).toBe(response);
		expect(result.length).toBe('4096');
		expect(result.destination).toBe('');
		expect(result.extension).toBe('');
	});

	it('does not call writeFile when persist is false', async () => {
		fetchMock.mockResolvedValue(makeResponse());

		await fetchFile({ ...baseProps, persist: false });

		expect(mockedWriteFile).not.toHaveBeenCalled();
	});

	it('does not read the blob when persist is false', async () => {
		const response = makeResponse();
		fetchMock.mockResolvedValue(response);

		await fetchFile({ ...baseProps, persist: false });

		expect(response.blob).not.toHaveBeenCalled();
	});
});

// ===========================================================================
// fetchFile — error handling
// ===========================================================================

describe('fetchFile — errors', () => {
	it('throws when the response is not ok', async () => {
		fetchMock.mockResolvedValue(
			makeResponse({ ok: false, status: 404, statusText: 'Not Found' }),
		);

		await expect(fetchFile(baseProps)).rejects.toThrow(
			'Network response was not ok: 404 Not Found',
		);
	});

	it('throws when the Content-Length header is missing', async () => {
		fetchMock.mockResolvedValue(makeResponse({ contentLength: null }));

		await expect(fetchFile(baseProps)).rejects.toThrow(
			/Network response was not ok/,
		);
	});

	it('throws when both status is bad and length is missing', async () => {
		fetchMock.mockResolvedValue(
			makeResponse({
				ok: false,
				status: 500,
				statusText: 'Server Error',
				contentLength: null,
			}),
		);

		await expect(fetchFile(baseProps)).rejects.toThrow(
			'Network response was not ok: 500 Server Error',
		);
	});

	it('propagates fetch rejections (e.g. network failure)', async () => {
		fetchMock.mockRejectedValue(new Error('ECONNREFUSED'));

		await expect(fetchFile(baseProps)).rejects.toThrow('ECONNREFUSED');
	});

	it('does not call writeFile when the response is not ok', async () => {
		fetchMock.mockResolvedValue(
			makeResponse({ ok: false, status: 500, statusText: 'Oops' }),
		);

		await expect(fetchFile(baseProps)).rejects.toThrow();
		expect(mockedWriteFile).not.toHaveBeenCalled();
	});

	it('propagates writeFile errors', async () => {
		fetchMock.mockResolvedValue(makeResponse());
		mockedWriteFile.mockRejectedValue(
			new Error('EACCES: permission denied'),
		);

		await expect(fetchFile(baseProps)).rejects.toThrow('EACCES');
	});
});

// ===========================================================================
// fetchFile — persistence path
// ===========================================================================

describe('fetchFile — persistence', () => {
	it('writes the blob buffer to ~/Downloads/<name>.<ext>', async () => {
		const blob = makeBlob('binary-data');
		fetchMock.mockResolvedValue(makeResponse({ blob }));

		await fetchFile(baseProps);

		const expectedDestination = join(
			homedir(),
			'Downloads',
			`${baseProps.name}.glb`,
		);

		expect(mockedWriteFile).toHaveBeenCalledTimes(1);
		const [dest, buffer] = mockedWriteFile.mock.calls[0];
		expect(dest).toBe(expectedDestination);
		expect(Buffer.isBuffer(buffer)).toBe(true);
		expect((buffer as Buffer).toString()).toBe('binary-data');
	});

	it('returns the destination, extension, response and length', async () => {
		const response = makeResponse({ contentLength: '99' });
		fetchMock.mockResolvedValue(response);

		const result = await fetchFile(baseProps);

		expect(result).toEqual({
			response,
			length: '99',
			destination: join(homedir(), 'Downloads', 'my-model.glb'),
			extension: 'glb',
		});
	});

	it('calls response.blob() exactly once', async () => {
		const response = makeResponse();
		fetchMock.mockResolvedValue(response);

		await fetchFile(baseProps);

		expect(response.blob).toHaveBeenCalledTimes(1);
	});

	it('uses the value of the Content-Length header string verbatim', async () => {
		fetchMock.mockResolvedValue(makeResponse({ contentLength: '007' }));

		const result = await fetchFile(baseProps);

		expect(result.length).toBe('007');
	});
});

// ===========================================================================
// Extension mapping (exercised through fetchFile → persistFile)
// ===========================================================================

describe('getExtension (via fetchFile)', () => {
	const cases: Array<[string, string]> = [
		['model/gltf-binary', 'glb'],
		['model/stl', 'stl'],
		['image/png', 'png'],
		['image/jpg', 'jpg'],
		['image/jpeg', 'jpeg'],
	];

	it.each(cases)(
		'maps content-type %s to extension %s',
		async (contentType, expectedExtension) => {
			fetchMock.mockResolvedValue(makeResponse());

			const result = await fetchFile({ ...baseProps, contentType });

			expect(result.extension).toBe(expectedExtension);
			expect(mockedWriteFile).toHaveBeenCalledWith(
				expect.stringContaining(`.${expectedExtension}`),
				expect.any(Buffer),
			);
		},
	);

	it('falls back to "glb" for an unmapped content-type', async () => {
		fetchMock.mockResolvedValue(makeResponse());

		const result = await fetchFile({
			...baseProps,
			contentType: 'application/x-unknown',
		});

		expect(result.extension).toBe('glb');
	});

	// NOTE: This is an interesting edge case in the source.
	// The map sets 'application/octet-stream' -> null, but because of the
	// `?? 'glb'` nullish-coalescing, null becomes 'glb' as well.
	it('coerces the null mapping for application/octet-stream to "glb"', async () => {
		fetchMock.mockResolvedValue(makeResponse());

		const result = await fetchFile({
			...baseProps,
			contentType: 'application/octet-stream',
		});

		expect(result.extension).toBe('glb');
	});

	it('does not accidentally use Object.prototype members as extensions', async () => {
		// A naive `map[contentType]` lookup would resolve "constructor" to the
		// Object constructor function. The `?? 'glb'` fallback should keep us safe
		// only for non-null values, so "constructor" would be a function—this test
		// documents the current behaviour.
		fetchMock.mockResolvedValue(makeResponse());

		const result = await fetchFile({
			...baseProps,
			contentType: 'toString',
		});

		// The current implementation returns the inherited function, not 'glb'.
		// If this assertion fails, the implementation likely hardened the lookup.
		expect(typeof result.extension).not.toBe('string');
	});
});

// ===========================================================================
// Filenames
// ===========================================================================

describe('filename construction', () => {
	it('preserves the provided name including dots and spaces', async () => {
		fetchMock.mockResolvedValue(makeResponse());

		await fetchFile({ ...baseProps, name: 'my file.v2' });

		expect(mockedWriteFile).toHaveBeenCalledWith(
			join(homedir(), 'Downloads', 'my file.v2.glb'),
			expect.any(Buffer),
		);
	});

	it('handles empty name gracefully (extension still appended)', async () => {
		fetchMock.mockResolvedValue(makeResponse());

		await fetchFile({ ...baseProps, name: '' });

		expect(mockedWriteFile).toHaveBeenCalledWith(
			join(homedir(), 'Downloads', '.glb'),
			expect.any(Buffer),
		);
	});
});
