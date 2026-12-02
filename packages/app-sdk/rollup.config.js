import commonjs from '@rollup/plugin-commonjs'
import json from '@rollup/plugin-json'
import { nodeResolve } from '@rollup/plugin-node-resolve'
import replace from '@rollup/plugin-replace'
import { terser } from 'rollup-plugin-terser'

export default {
	// Bundles the tsc + tsc-alias output: @rollup/plugin-typescript needs the
	// JS compiler API, which TypeScript 7 no longer ships.
	input: 'dist/browser-entry.js',
	output: [
		{
			file: 'dist/app-sdk.js',
			format: 'umd',
			name: 'startaleAppSdk',
			sourcemap: true,
			inlineDynamicImports: true,
			exports: 'named',
		},
		{
			file: 'dist/app-sdk.min.js',
			format: 'umd',
			name: 'startaleAppSdk',
			sourcemap: true,
			inlineDynamicImports: true,
			exports: 'named',
			plugins: [terser()],
		},
	],
	plugins: [
		replace({
			'process.env.NODE_ENV': JSON.stringify('production'),
			preventAssignment: true,
		}),
		json(),
		nodeResolve({
			browser: true,
			preferBuiltins: false,
			dedupe: ['viem', 'ox'],
		}),
		commonjs(),
	],
	external: [],
	onwarn(warning, warn) {
		// Ignore PURE comment warnings from ox and viem
		if (
			warning.code === 'INVALID_ANNOTATION' &&
			warning.message.includes('/*#__PURE__*/')
		) {
			return
		}
		// Ignore circular dependency warnings from viem and ox (these are handled internally)
		if (
			warning.code === 'CIRCULAR_DEPENDENCY' &&
			(warning.message.includes('node_modules/viem') ||
				warning.message.includes('node_modules/ox'))
		) {
			return
		}
		warn(warning)
	},
}
