import { defineConfig } from 'vitest/config';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

let gitSha = 'unknown';
try {
	gitSha = execSync('git rev-parse --short HEAD').toString().trim();
} catch {
	// not a git checkout (e.g. tarball build) — keep the fallback
}

const base = (process.env.BASE_PATH ?? '') as '' | `/${string}`;

export default defineConfig({
	define: {
		__APP_BASE__: JSON.stringify(base),
		__APP_CHANNEL__: JSON.stringify(process.env.OCT_APP_CHANNEL === 'preview' ? 'preview' : 'standard'),
		__APP_VERSION__: JSON.stringify(pkg.version),
		__GIT_SHA__: JSON.stringify(gitSha),
		__BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10))
	},
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) => filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter(),
			// Reduce simultaneous worker fetches on each offline document load.
			output: { bundleStrategy: 'single' },
			alias: { '$lib': 'src/lib' },
			paths: {
				base
			}
		})
	],
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'server',
					environment: 'node',
					include: ['src/**/*.{test,spec}.{js,ts}'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			}
		]
	}
});
