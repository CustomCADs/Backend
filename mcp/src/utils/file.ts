import { join } from 'node:path';
import { homedir } from 'node:os';
import { writeFile } from 'node:fs/promises';
import { DownloadResponse } from '@customcads/react-sdk';

const getExtension = (contentType: string) => {
	const map: Record<string, string | null> = {
		'model/gltf-binary': 'glb',
		'model/stl': 'stl',
		'image/png': 'png',
		'image/jpg': 'jpg',
		'image/jpeg': 'jpeg',
		'application/octet-stream': null,
	};
	return map[contentType] ?? 'glb';
};
const persistFile = async (file: {
	name: string;
	extension: string;
	blob: Blob;
}) => {
	const destination = join(
		homedir(),
		'Downloads',
		`${file.name}.${file.extension}`,
	);

	await writeFile(destination, Buffer.from(await file.blob.arrayBuffer()));
	return { destination, extension: file.extension };
};

type Props = DownloadResponse & { name: string; persist: boolean };
export const fetchFile = async ({
	contentType,
	presignedUrl,
	name,
	persist,
}: Props) => {
	const response = await fetch(presignedUrl, {
		headers: {
			'Content-Type': contentType,
		},
	});

	const length = response.headers.get('Content-Length');
	if (!response.ok || !length) {
		throw new Error(
			`Network response was not ok: ${response.status} ${response.statusText}`,
		);
	}

	if (!persist) return { response, length, destination: '', extension: '' };

	const details = await persistFile({
		name,
		extension: getExtension(contentType),
		blob: await response.blob(),
	});
	return { ...details, response, length };
};
