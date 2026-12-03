// platform-helpers.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// ---------------------------------------------------------------------------
// Mocks — declared before importing the module under test.
// ---------------------------------------------------------------------------

vi.mock('node:os', () => ({
	platform: vi.fn(),
}));

vi.mock('node:child_process', () => ({
	execFile: vi.fn(),
}));

import { platform } from 'node:os';
import { execFile } from 'node:child_process';
import { notify, openCad, openImage } from './platform';

const mockedPlatform = vi.mocked(platform);
const mockedExecFile = vi.mocked(execFile);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** The callback signature execFile invokes: (err, stdout, stderr). */
type ExecCallback = (
	err: NodeJS.ErrnoException | null,
	stdout: string,
	stderr: string,
) => void;

/**
 * Configure the execFile mock so it resolves like a real successful run and
 * lets us invoke the callback synchronously on demand.
 */
const setExecFileSuccess = () => {
	mockedExecFile.mockImplementation(((
		_cmd: string,
		_args: string[],
		cb: ExecCallback,
	) => {
		cb(null, '', '');
	}) as unknown as typeof execFile);
};

/** Configure execFile to invoke its callback with an error. */
const setExecFileFailure = (message = 'boom', stderr = 'stderr-output') => {
	mockedExecFile.mockImplementation(((
		_cmd: string,
		_args: string[],
		cb: ExecCallback,
	) => {
		cb(new Error(message), '', stderr);
	}) as unknown as typeof execFile);
};

let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
	mockedExecFile.mockReset();
	mockedPlatform.mockReset();
	consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
	vi.restoreAllMocks();
});

// ===========================================================================
// notify
// ===========================================================================

describe('notify', () => {
	it('calls notify-send with the message on linux', () => {
		mockedPlatform.mockReturnValue('linux');
		setExecFileSuccess();

		notify('Download complete');

		expect(mockedExecFile).toHaveBeenCalledTimes(1);
		expect(mockedExecFile).toHaveBeenCalledWith(
			'notify-send',
			['Download complete'],
			expect.any(Function),
		);
	});

	it('calls osascript with a display notification script on darwin', () => {
		mockedPlatform.mockReturnValue('darwin');
		setExecFileSuccess();

		notify('Hello world');

		expect(mockedExecFile).toHaveBeenCalledTimes(1);
		expect(mockedExecFile).toHaveBeenCalledWith(
			'osascript',
			[
				'-e',
				'display notification "Hello world" with title "Downloaded"',
			],
			expect.any(Function),
		);
	});

	it('embeds the message verbatim (including quotes) into the AppleScript', () => {
		mockedPlatform.mockReturnValue('darwin');
		setExecFileSuccess();

		notify('say "hi"');

		const [, args] = mockedExecFile.mock.calls[0];
		expect(args![1]).toBe(
			'display notification "say "hi"" with title "Downloaded"',
		);
	});

	it('does nothing on win32 (no case)', () => {
		mockedPlatform.mockReturnValue('win32');

		notify('anything');

		expect(mockedExecFile).not.toHaveBeenCalled();
	});

	it('does nothing on an unknown platform', () => {
		mockedPlatform.mockReturnValue('freebsd');

		notify('anything');

		expect(mockedExecFile).not.toHaveBeenCalled();
	});

	it('logs to console.error when the underlying command fails', () => {
		mockedPlatform.mockReturnValue('linux');
		setExecFileFailure('command not found', 'notify-send: not found');

		notify('ping');

		expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
		expect(consoleErrorSpy).toHaveBeenCalledWith(
			'notify-send failed:',
			'command not found',
			'notify-send: not found',
		);
	});

	it('does not log when the command succeeds', () => {
		mockedPlatform.mockReturnValue('linux');
		setExecFileSuccess();

		notify('ping');

		expect(consoleErrorSpy).not.toHaveBeenCalled();
	});
});

// ===========================================================================
// openCad
// ===========================================================================

describe('openCad', () => {
	it('uses f3d on linux', () => {
		mockedPlatform.mockReturnValue('linux');
		setExecFileSuccess();

		openCad('/models/model.glb');

		expect(mockedExecFile).toHaveBeenCalledWith(
			'f3d',
			['/models/model.glb'],
			expect.any(Function),
		);
	});

	it('uses open on darwin', () => {
		mockedPlatform.mockReturnValue('darwin');
		setExecFileSuccess();

		openCad('/models/model.glb');

		expect(mockedExecFile).toHaveBeenCalledWith(
			'open',
			['/models/model.glb'],
			expect.any(Function),
		);
	});

	it('uses explorer on win32', () => {
		mockedPlatform.mockReturnValue('win32');
		setExecFileSuccess();

		openCad('C:\\models\\model.glb');

		expect(mockedExecFile).toHaveBeenCalledWith(
			'explorer',
			['C:\\models\\model.glb'],
			expect.any(Function),
		);
	});

	it('does nothing on an unsupported platform', () => {
		mockedPlatform.mockReturnValue('aix');

		openCad('/models/model.glb');

		expect(mockedExecFile).not.toHaveBeenCalled();
	});

	it('passes the path through verbatim (spaces and unicode)', () => {
		mockedPlatform.mockReturnValue('linux');
		setExecFileSuccess();

		const path = '/home/user/My Models/üñïçødé ⭐.glb';
		openCad(path);

		expect(mockedExecFile.mock.calls[0][1]).toEqual([path]);
	});

	it('logs the failure with the command name when f3d errors', () => {
		mockedPlatform.mockReturnValue('linux');
		setExecFileFailure('ENOENT', 'f3d: not found');

		openCad('/x.glb');

		expect(consoleErrorSpy).toHaveBeenCalledWith(
			'f3d failed:',
			'ENOENT',
			'f3d: not found',
		);
	});

	it('logs the failure with the command name when open errors (darwin)', () => {
		mockedPlatform.mockReturnValue('darwin');
		setExecFileFailure('denied', 'operation not permitted');

		openCad('/x.glb');

		expect(consoleErrorSpy).toHaveBeenCalledWith(
			'open failed:',
			'denied',
			'operation not permitted',
		);
	});
});

// ===========================================================================
// openImage
// ===========================================================================

describe('openImage', () => {
	it('uses xdg-open on linux', () => {
		mockedPlatform.mockReturnValue('linux');
		setExecFileSuccess();

		openImage('/images/render.png');

		expect(mockedExecFile).toHaveBeenCalledWith(
			'xdg-open',
			['/images/render.png'],
			expect.any(Function),
		);
	});

	it('uses open on darwin', () => {
		mockedPlatform.mockReturnValue('darwin');
		setExecFileSuccess();

		openImage('/images/render.png');

		expect(mockedExecFile).toHaveBeenCalledWith(
			'open',
			['/images/render.png'],
			expect.any(Function),
		);
	});

	it('uses explorer on win32', () => {
		mockedPlatform.mockReturnValue('win32');
		setExecFileSuccess();

		openImage('C:\\images\\render.png');

		expect(mockedExecFile).toHaveBeenCalledWith(
			'explorer',
			['C:\\images\\render.png'],
			expect.any(Function),
		);
	});

	it('does nothing on an unsupported platform', () => {
		mockedPlatform.mockReturnValue('sunos');

		openImage('/images/render.png');

		expect(mockedExecFile).not.toHaveBeenCalled();
	});

	it('logs the failure with the command name when xdg-open errors', () => {
		mockedPlatform.mockReturnValue('linux');
		setExecFileFailure('exit code 3', 'xdg-open: no method available');

		openImage('/x.png');

		expect(consoleErrorSpy).toHaveBeenCalledWith(
			'xdg-open failed:',
			'exit code 3',
			'xdg-open: no method available',
		);
	});
});

// ===========================================================================
// Cross-cutting: platform() is consulted exactly once per call
// ===========================================================================

describe('platform dispatch', () => {
	it.each([
		['notify', () => notify('x')],
		['openCad', () => openCad('/p')],
		['openImage', () => openImage('/p')],
	] as const)('%s calls platform() exactly once', (_name, fn) => {
		mockedPlatform.mockReturnValue('linux');
		setExecFileSuccess();

		fn();

		expect(mockedPlatform).toHaveBeenCalledTimes(1);
	});

	it('never invokes execFile when platform returns an empty string', () => {
		mockedPlatform.mockReturnValue('' as unknown as NodeJS.Platform);

		notify('x');
		openCad('/p');
		openImage('/p');

		expect(mockedExecFile).not.toHaveBeenCalled();
	});
});
