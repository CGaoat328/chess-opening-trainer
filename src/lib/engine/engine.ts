import { version } from '$app/env';
import { base } from '$lib/base';
import { normalizeToWhite, parseBestMove, parseInfoLine, type EvalScore } from './uci';

export type Strength = { elo: number } | { full: true };

export interface EvalResult extends EvalScore {
	bestUci: string | null;
	pv: string[];
	/**
	 * Top lines, best first, when `multiPv > 1` was requested. Scores are
	 * White-normalized like the top-level one. Shorter than `multiPv` when the
	 * position has fewer legal moves.
	 */
	lines: { score: EvalScore; pv: string[]; depth?: number }[];
}

const ENGINE_JS = 'stockfish-18-lite-single.js';
const enginePath = `${base}/stockfish/${ENGINE_JS}`;
const scriptWorker = () => new Worker(enginePath);

// After a WebKit disconnect both worker and document requests may miss
// interception. Only use this build's installed, fixed engine assets.
async function installedEngine(signal: AbortSignal) {
	const read = async (path: string, mime: RegExp) => {
		const url = new URL(path, location.origin);
		const installed = await caches.match(url.href, {cacheName:'personal-chess-trainer:'+version});
		signal.throwIfAborted();
		const response = installed ?? await fetch(url, {signal, mode:'same-origin', redirect:'error'});
		if (!response.ok || !mime.test(response.headers.get('content-type') ?? '')) {
			throw Error('Stockfish offline files unavailable. Reconnect and retry.');
		}
		return response.blob();
	};
	return Promise.all([
		read(enginePath, /^(text|application)\/javascript(?:;|$)/i),
		read(enginePath.replace(/\.js$/, '.wasm'), /^application\/wasm(?:;|$)/i)
	]);
}
/** UCI_Elo floor for stockfish; below this we fall back to Skill Level 0–5. */
export const UCI_ELO_FLOOR = 1320;
export const MIN_ELO = 400;
export const MAX_ELO = 2800;

/**
 * Singleton wrapper around a Stockfish web worker.
 * All commands go through a promise FIFO queue — exactly one `go` in flight.
 * Never bundled: the engine is served verbatim from static/stockfish/.
 */
export class Engine {
	private worker: Worker | null = null;
	private initPromise: Promise<void> | null = null;
	private chain: Promise<unknown> = Promise.resolve();
	private listeners = new Set<(line: string) => void>();
	private playStrength: Strength = { full: true };
	private failures = new Set<(error: Error) => void>();
	private recovery: AbortController | null = null;
	private objectURLs: string[] = [];
	constructor(private readonly createWorker: () => Worker = scriptWorker, private readonly deadlineMs = 30000) {}

	private clearRecovery() {
		this.recovery?.abort();
		this.recovery = null;
		for (const url of this.objectURLs.splice(0)) URL.revokeObjectURL(url);
	}

	private reset(error: Error): void {
		this.clearRecovery();
		const worker = this.worker;
		this.worker = null;
		this.initPromise = null;
		worker?.terminate();
		for (const fail of [...this.failures]) fail(error);
		this.listeners.clear();
	}

	/** Release the WASM heap once existing work drains. A new owner can
	 * supersede this request by queuing a search before the drain completes. */
	async releaseWhenIdle(): Promise<void> {
		const tail = this.chain;
		await tail;
		if (tail === this.chain && !this.failures.size && this.worker) {
			this.reset(new Error('Stockfish released'));
		}
	}

	init(): Promise<void> {
		if (this.initPromise) return this.initPromise;
		let starting = true;
		const attach = (worker: Worker, retry: boolean) => {
			this.worker = worker;
			worker.onmessage = (e: MessageEvent) => {
				if (this.worker !== worker) return;
				for (const line of String(e.data).split(/\r?\n/)) {
					for (const listener of [...this.listeners]) listener(line.trim());
				}
			};
			worker.onerror = (e) => {
				if (this.worker !== worker) return;
				// WebKit can report an empty error when the script request fails
				// during offline navigation. Keep the original handshake deadline.
				if (starting && retry && !e.message) {
					worker.terminate();
					this.worker = null;
					setTimeout(async () => {
						if (!starting || this.initPromise !== ready) return;
						try {
							if (this.createWorker === scriptWorker && navigator.serviceWorker?.controller) {
								this.recovery = new AbortController();
								const [js, wasm] = await installedEngine(this.recovery.signal);
								if (this.initPromise !== ready) return;
								const url = (blob: Blob) => {
									const value = URL.createObjectURL(blob);
									this.objectURLs.push(value);
									return value;
								};
								// Stockfish 18 accepts the encoded WASM URL in the fragment.
								attach(new Worker(url(js)+'#'+encodeURIComponent(url(wasm))), false);
							} else attach(this.createWorker(), false);
							this.send('uci');
						} catch (err) {
							if (this.initPromise === ready) this.reset(err instanceof Error ? err : new Error(String(err)));
						}
					}, 250);
					return;
				}
				this.reset(new Error(e.message ? 'Stockfish worker error: '+e.message :
					'Stockfish could not load. Check offline files and retry.'));
			};
			worker.onmessageerror = () => { if (this.worker === worker) this.reset(new Error('Stockfish message error')); };
		};
		try { attach(this.createWorker(), true); } catch (e) { return Promise.reject(e); }
		const ready = this.expect(line => {
			if (line !== 'uciok') return;
			starting = false;
			this.clearRecovery();
			return true;
		}).then(() => undefined);
		this.initPromise = ready;
		this.send('uci');
		return ready;
	}

	/** Strength used for bot moves (bestMove). Evaluation always runs at full strength. */
	setStrength(strength: Strength): void {
		this.playStrength = strength;
	}

	newGame(): Promise<void> {
		return this.enqueue(async () => {
			await this.init();
			this.send('ucinewgame');
			await this.ready();
		});
	}

	/** Best move at the configured play strength. */
	bestMove(fen: string, opts: { movetimeMs?: number; signal?: AbortSignal } = {}): Promise<{ uci: string | null }> {
		const movetime = opts.movetimeMs ?? 400;
		const strength = { ...this.playStrength };
		return this.enqueue(async () => {
			opts.signal?.throwIfAborted();
			await this.init();
			opts.signal?.throwIfAborted();
			this.applyStrength(strength);
			this.setOption('MultiPV', '1');
			await this.ready();
			opts.signal?.throwIfAborted();
			this.send(`position fen ${fen}`);
			return this.search(movetime, opts.signal);
		});
	}

	/**
	 * Full-strength evaluation. Scores normalized to White's perspective.
	 * `multiPv > 1` also returns the runner-up lines (review uses the gap to the
	 * second-best move to spot only-moves); it costs search speed, so leave it
	 * at 1 unless those lines are used.
	 */
	evaluate(fen: string, opts: { movetimeMs?: number; multiPv?: number; signal?: AbortSignal; history?: {start:string; moves:string[]} } = {}): Promise<EvalResult> {
		const movetime = opts.movetimeMs ?? 400;
		const multiPv = Math.max(1, opts.multiPv ?? 1);
		const sideToMove = fen.split(' ')[1] as 'w' | 'b';
		return this.enqueue(async () => {
			opts.signal?.throwIfAborted();
			await this.init();
			opts.signal?.throwIfAborted();
			this.applyStrength({ full: true });
			this.setOption('MultiPV', String(multiPv));
			await this.ready();
			opts.signal?.throwIfAborted();
			const line = opts.history;
   this.send(line?.moves.length ? `position fen ${line.start} moves ${line.moves.join(' ')}` : `position fen ${fen}`);
			// Deepest line seen per multipv rank; the engine re-emits all ranks each
			// iteration, so the last one for a rank is its final line.
			const byRank = new Map<number, { score: EvalScore; pv: string[]; depth: number }>();
			const infoListener = (line: string) => {
				const info = parseInfoLine(line);
				if (info) byRank.set(info.multipv, { score: info.score, pv: info.pv, depth: info.depth });
			};
			this.listeners.add(infoListener);
			try {
				const { uci } = await this.search(movetime, opts.signal);
				const lines = [...byRank.entries()]
					.sort((a, b) => a[0] - b[0])
					.map(([, l]) => ({ score: normalizeToWhite(l.score, sideToMove), pv: l.pv, depth: l.depth }));
				const top = lines[0];
				return { ...(top?.score ?? {}), bestUci: uci, pv: top?.pv ?? [], lines };
			} finally {
				this.listeners.delete(infoListener);
			}
		});
	}

	/** Cancellation belongs to the active FIFO job, never to a later owner.
	 * Drain its bestmove before starting the next search, or replace a worker
	 * that fails to acknowledge stop. Both bot and evaluation jobs use this. */
	private async search(movetime: number, signal?: AbortSignal): Promise<{uci:string|null}> {
		signal?.throwIfAborted();
		const worker = this.worker;
		let stopTimer: ReturnType<typeof setTimeout> | undefined;
		const stop = () => {
			if (!worker || this.worker !== worker) return;
			this.send('stop');
			stopTimer = setTimeout(() => {
				if (this.worker === worker) this.reset(new Error('Stockfish did not stop; worker restarted for the next request.'));
			}, 1500);
		};
		try {
			const best = this.expect(parseBestMove, Math.max(this.deadlineMs, movetime + 10000));
			signal?.addEventListener('abort', stop, {once:true});
			this.send(`go movetime ${movetime}`);
			const result = await best;
			signal?.throwIfAborted();
			return result;
		} finally {
			signal?.removeEventListener('abort', stop);
			clearTimeout(stopTimer);
		}
	}

	private applyStrength(strength: Strength): void {
		if ('full' in strength) {
			this.setOption('UCI_LimitStrength', 'false');
			this.setOption('Skill Level', '20');
		} else if (strength.elo >= UCI_ELO_FLOOR) {
			this.setOption('Skill Level', '20');
			this.setOption('UCI_LimitStrength', 'true');
			this.setOption('UCI_Elo', String(strength.elo));
		} else {
			// Below the UCI_Elo floor: map [MIN_ELO, floor) onto Skill Level 0–5.
			const t = (strength.elo - MIN_ELO) / (UCI_ELO_FLOOR - MIN_ELO);
			const skill = Math.max(0, Math.min(5, Math.round(t * 5)));
			this.setOption('UCI_LimitStrength', 'false');
			this.setOption('Skill Level', String(skill));
		}
	}

	private setOption(name: string, value: string): void {
		this.send(`setoption name ${name} value ${value}`);
	}

	private send(cmd: string): void {
		try { if (!this.worker) throw Error('Stockfish worker unavailable'); this.worker.postMessage(cmd); }
		catch (e) { this.reset(e instanceof Error ? e : new Error(String(e))); }
	}

	private ready(): Promise<void> {
		const ok = this.expect((line) => (line === 'readyok' ? true : undefined));
		this.send('isready');
		return ok.then(() => undefined);
	}

	/** Resolve with the first non-nullish result of `match` over incoming lines. */
	private expect<T>(match: (line: string) => T | null | undefined, timeoutMs = this.deadlineMs): Promise<T> {
		return new Promise<T>((resolve, reject) => {
			const cleanup = () => { clearTimeout(timer); this.listeners.delete(listener); this.failures.delete(fail); };
			const fail = (error: Error) => { cleanup(); reject(error); };
			const listener = (line: string) => {
				const result = match(line);
				if (result !== null && result !== undefined) { cleanup(); resolve(result); }
			};
			const timer = setTimeout(() => this.reset(new Error('Stockfish response timed out; retry to restart the engine.')), timeoutMs);
			this.listeners.add(listener);
			this.failures.add(fail);
			if (!this.worker) fail(new Error('Stockfish worker unavailable'));
		});
	}

	/** FIFO queue: each job runs after the previous one settles. */
	private enqueue<T>(job: () => Promise<T>): Promise<T> {
		const run = this.chain.then(job, job);
		this.chain = run.catch(() => {});
		return run;
	}
}

export const engine = new Engine();
