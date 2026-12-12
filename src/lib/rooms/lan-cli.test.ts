import {describe, expect, it} from 'vitest';
import {parseLanCli, ROOM_CLI_HELP, loadRoomTls} from './lan-cli';
import {mkdtemp,mkdir,writeFile,rm,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

describe('room companion startup options', () => {
	it('defaults to local-only HTTP, even when a creation key exists', () => {
		expect(parseLanCli([], 'x'.repeat(32))).toEqual({
			host: '127.0.0.1', port: 4180, directory: 'build'
		});
	});
	it('accepts explicit LAN binding, port and directory with spaces', () => {
		expect(parseLanCli(['--host', '0.0.0.0', '--port', '8080', '--dir', 'my build'])).toEqual({
			host: '0.0.0.0', port: 8080, directory: 'my build'
		});
	});
	it.each([
		['--host'], ['--host', '--port', '4180'], ['--dir', ' '],
		['--host', '0.0.0.0', '--host', '127.0.0.1'],
		['--hots', '0.0.0.0'], ['--host', '192.168.1.2'],
		['--port', '0'], ['--port', '65536'], ['--port', '1e3'],
		['--port', '0x50'], ['--port', '80.5'],
		['--tls-cert', 'cert.pem'], ['--tls-key', 'key.pem'],
		['--public-host', 'example.test']
	])('rejects malformed or incomplete arguments: %j', (...args) => {
		expect(() => parseLanCli(args)).toThrow();
	});
	const tls = ['--tls-cert', 'cert.pem', '--tls-key', 'key.pem', '--public-host', 'Rooms.Example.test'];
	it('requires a valid creation key and normalizes the hostname', () => {
		expect(() => parseLanCli(tls)).toThrow('OCT_ROOM_CREATION_KEY');
		expect(() => parseLanCli(tls, 'x'.repeat(31))).toThrow();
		expect(() => parseLanCli(tls, 'x'.repeat(513))).toThrow();
		expect(parseLanCli(tls, 'x'.repeat(32)).tls).toEqual({
			certPath: 'cert.pem', keyPath: 'key.pem', publicHost: 'rooms.example.test', creationKey: 'x'.repeat(32)
		});
	});
	it.each(['https://example.test', 'example.test:443', 'a..test', '-a.test', 'a-.test', 'a/test'])(
		'rejects invalid public host %s',
		(host) => expect(() => parseLanCli([...tls.slice(0, -1), host], 'x'.repeat(32))).toThrow()
	);
	it('requires an explicit state directory and does not combine persistence with HTTPS', () => {
		expect(parseLanCli(['--state-dir', 'private games']).stateDirectory).toBe('private games');
		expect(parseLanCli([]).stateDirectory).toBeUndefined();
		expect(() => parseLanCli(['--state-dir'])).toThrow('Missing value');
		expect(() => parseLanCli([...tls, '--state-dir', 'private'], 'x'.repeat(32))).toThrow('trusted HTTP LAN');
	});
	it('does not echo the creation key in errors or help', () => {
		const secret = 'private-test-key';
		expect(() => parseLanCli(tls, secret)).toThrow('OCT_ROOM_CREATION_KEY');
		expect(ROOM_CLI_HELP).not.toContain(secret);
	});
});


describe('TLS material location',()=>{
	it('allows external files and rejects files under the canonical served directory',async()=>{
		const dir=await mkdtemp(join(tmpdir(),'oct-tls-location-'));
		try{
			const root=join(dir,'build'),external=join(dir,'build-secrets');
			await mkdir(root);await mkdir(external);
			const certPath=join(external,'cert.pem'),keyPath=join(external,'key.pem'),inside=join(root,'key.pem');
			await writeFile(certPath,'synthetic cert');await writeFile(keyPath,'synthetic key');await writeFile(inside,'not public');
			const tls={certPath,keyPath,creationKey:'x'.repeat(32),publicHost:'localhost'};
			const loaded=await loadRoomTls(root,tls);
			expect(loaded.cert.toString()).toBe('synthetic cert');
			expect(loaded.key.toString()).toBe('synthetic key');
			await expect(loadRoomTls(root,{...tls,keyPath:inside})).rejects.toThrow('outside the static build directory');
			await expect(loadRoomTls(root,{...tls,certPath:inside})).rejects.toThrow('outside the static build directory');
			await expect(loadRoomTls(root,{...tls,keyPath:external})).rejects.toThrow('regular files');
			const alias=join(dir,'build-alias');await symlink(root,alias,'junction');
			await expect(loadRoomTls(alias,{...tls,keyPath:inside})).rejects.toThrow('outside the static build directory');
			await expect(loadRoomTls(root,{...tls,keyPath:join(alias,'key.pem')})).rejects.toThrow('outside the static build directory');
		}finally{await rm(dir,{recursive:true,force:true});}
	});
});
