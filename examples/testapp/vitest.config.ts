import { defineConfig } from 'vitest/config'

export default defineConfig({
	test: {
		environment: 'jsdom',
		globals: true,
		setupFiles: ['./setupTests.ts'],
		// Node 25+ ships its own global localStorage, which shadows jsdom's
		execArgv: ['--no-experimental-webstorage'],
	},
})
