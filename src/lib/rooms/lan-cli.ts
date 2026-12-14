import {readFile,realpath,stat} from 'node:fs/promises';
import {relative,isAbsolute,sep} from 'node:path';

/** Strict startup parsing for the room companion. Parsing itself does not open sockets or files. */
export const ROOM_CLI_HELP = [
	'Usage: npm run room:lan -- [options]',
	'  --host 127.0.0.1 | 0.0.0.0  (default: loopback only)',
	'  --port PORT                   (default: 4180)',
	'  --dir DIRECTORY               (default: build; root-path build required)',
	'  --state-dir DIRECTORY         (optional private LAN game persistence)',
	'  --tls-cert FILE --tls-key FILE --public-host HOSTNAME',
	'                                (all required together for HTTPS)',
	'  --help                        (print this message and exit)',
	'HTTPS also requires OCT_ROOM_CREATION_KEY (32–512 characters).',
	'TLS certificate and key files must be outside the static build directory.',
	'Use 0.0.0.0 only on trusted LANs or separately approved HTTPS infrastructure.',
	'Never port-forward the HTTP companion.'
].join('\n');

const FLAGS = new Set(['--host', '--port', '--dir', '--tls-cert', '--tls-key', '--public-host', '--state-dir']);

export type LanCli = {
	host: '127.0.0.1' | '0.0.0.0';
	port: number;
	directory: string;
	stateDirectory?: string;
	tls?: { certPath: string; keyPath: string; publicHost: string; creationKey: string };
};

function validHostname(value: string): boolean {
	return value.length <= 253 && value.split('.').every(
		(label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label)
	);
}

export function parseLanCli(args: readonly string[], creationKey = ''): LanCli {
	const values = new Map<string, string>();
	for (let i = 0; i < args.length; i += 2) {
		const name = args[i];
		if (!FLAGS.has(name)) throw Error('Unknown option: ' + name + '. Use --help.');
		if (values.has(name)) throw Error('Duplicate option: ' + name + '.');
		const value = args[i + 1];
		if (value === undefined || !value.trim() || value.startsWith('--')) {
			throw Error('Missing value for ' + name + '.');
		}
		values.set(name, value);
	}
	const host = values.get('--host') ?? '127.0.0.1';
	if (host !== '127.0.0.1' && host !== '0.0.0.0') {
		throw Error('Use 127.0.0.1 for local-only, or 0.0.0.0 for trusted LAN.');
	}
	const rawPort = values.get('--port') ?? '4180';
	const port = Number(rawPort);
	if (!/^\d+$/.test(rawPort) || !Number.isInteger(port) || port < 1 || port > 65535) {
		throw Error('Choose an integer port between 1 and 65535.');
	}
	const directory = values.get('--dir') ?? 'build';
	const stateDirectory = values.get('--state-dir');
	const certPath = values.get('--tls-cert');
	const keyPath = values.get('--tls-key');
	const publicHost = values.get('--public-host');
	if (certPath !== undefined || keyPath !== undefined || publicHost !== undefined) {
		if(stateDirectory!==undefined)throw Error('Durable room storage is available only for trusted HTTP LAN rooms.');
		if (!certPath || !keyPath || !publicHost || !validHostname(publicHost)) {
			throw Error('Provide --tls-cert, --tls-key and --public-host (hostname only).');
		}
		if (creationKey.length < 32 || creationKey.length > 512) {
			throw Error('HTTPS hosting requires OCT_ROOM_CREATION_KEY of 32–512 characters.');
		}
		return {host, port, directory, tls: {certPath, keyPath, publicHost: publicHost.toLowerCase(), creationKey}};
	}
	return {host, port, directory,...(stateDirectory!==undefined?{stateDirectory}:{})};
}


/** Read configured TLS material only after checking its canonical location. */
export async function loadRoomTls(directory: string, tls: NonNullable<LanCli['tls']>) {
	const [root, certPath, keyPath] = await Promise.all([
		realpath(directory), realpath(tls.certPath), realpath(tls.keyPath)
	]);
	for (const file of [certPath, keyPath]) {
		const r = relative(root, file);
		if (r === '' || (r !== '..' && !r.startsWith('..' + sep) && !isAbsolute(r))) {
			throw Error('TLS certificate and key must be outside the static build directory.');
		}
		if (!(await stat(file)).isFile()) throw Error('TLS certificate and key must be regular files.');
	}
	const [cert, key] = await Promise.all([readFile(certPath), readFile(keyPath)]);
	return {cert, key, creationKey: tls.creationKey};
}
