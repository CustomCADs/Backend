import { platform } from 'node:os';
import { execFile } from 'node:child_process';

const run = (cmd: string, args: string[]) =>
	execFile(cmd, args, (err, _, stderr) => {
		if (err) console.error(`${cmd} failed:`, err.message, stderr);
	});

export const notify = (message: string) => {
	switch (platform()) {
		case 'linux':
			run('notify-send', [message]);
			break;
		case 'darwin':
			run('osascript', [
				'-e',
				`display notification "${message}" with title "Downloaded"`,
			]);
			break;
	}
};
export const openCad = (path: string) => {
	switch (platform()) {
		case 'linux':
			run('f3d', [path]);
			break;
		case 'darwin':
			run('open', [path]);
			break;
		case 'win32':
			run('explorer', [path]);
			break;
	}
};
export const openImage = (path: string) => {
	switch (platform()) {
		case 'linux':
			run('xdg-open', [path]);
			break;
		case 'darwin':
			run('open', [path]);
			break;
		case 'win32':
			run('explorer', [path]);
			break;
	}
};
