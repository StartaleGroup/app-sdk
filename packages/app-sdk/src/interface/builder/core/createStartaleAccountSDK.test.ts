import * as farcasterProviderModule from ':core/communicator/FarcasterProvider.js'
import * as telemetryModule from ':core/telemetry/initCCA.js'
import { store } from ':store/store.js'
import * as checkCrossOriginModule from ':util/checkCrossOriginOpenerPolicy.js'
import * as validatePreferencesModule from ':util/validatePreferences.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BaseAccountProvider } from './BaseAccountProvider.js'
import {
	CreateProviderOptions,
	createStartaleAccountSDK,
} from './createStartaleAccountSDK.js'
import * as getInjectedProviderModule from './getInjectedProvider.js'

// Mock all dependencies
vi.mock(':store/store.js', () => ({
	store: {
		config: {
			set: vi.fn(),
		},
		persist: {
			rehydrate: vi.fn(),
		},
	},
}))

vi.mock(':core/telemetry/initCCA.js', () => ({
	loadTelemetryScript: vi.fn(),
}))

vi.mock(':util/checkCrossOriginOpenerPolicy.js', () => ({
	checkCrossOriginOpenerPolicy: vi.fn(),
}))

vi.mock(':util/validatePreferences.js', () => ({
	validatePreferences: vi.fn(),
}))

vi.mock('./BaseAccountProvider.js', () => ({
	BaseAccountProvider: vi.fn(),
}))

vi.mock('./getInjectedProvider.js', () => ({
	getInjectedProvider: vi.fn(),
}))

vi.mock(':core/communicator/FarcasterProvider.js', () => ({
	FarcasterProvider: vi.fn(),
}))

const mockStore = store as any
const mockLoadTelemetryScript = telemetryModule.loadTelemetryScript as any
const mockCheckCrossOriginOpenerPolicy =
	checkCrossOriginModule.checkCrossOriginOpenerPolicy as any
const mockValidatePreferences =
	validatePreferencesModule.validatePreferences as any
const mockBaseAccountProvider = BaseAccountProvider as any
const mockGetInjectedProvider =
	getInjectedProviderModule.getInjectedProvider as any
const mockFarcasterProvider =
	farcasterProviderModule.FarcasterProvider as any

describe('createProvider', () => {
	beforeEach(() => {
		vi.clearAllMocks()
		mockBaseAccountProvider.mockImplementation(
			class {
				mockProvider = true
			},
		)
		// Default: getInjectedProvider returns null to test BaseAccountProvider fallback
		mockGetInjectedProvider.mockReturnValue(null)
	})

	describe('Basic functionality', () => {
		it('should create a provider with minimal parameters', () => {
			const result = createStartaleAccountSDK({}).getProvider()

			expect(mockBaseAccountProvider).toHaveBeenCalledWith({
				metadata: {
					appName: 'App',
					appLogoUrl: '',
					appChainIds: [],
				},
				preference: {},
				paymasterOptions: undefined,
			})

			expect(result).toEqual({ mockProvider: true })
		})

		it('should create a provider with custom app metadata', () => {
			const params: CreateProviderOptions = {
				appName: 'Test App',
				appLogoUrl: 'https://example.com/logo.png',
				appChainIds: [1, 137],
			}

			createStartaleAccountSDK(params).getProvider()

			expect(mockBaseAccountProvider).toHaveBeenCalledWith({
				metadata: {
					appName: 'Test App',
					appLogoUrl: 'https://example.com/logo.png',
					appChainIds: [1, 137],
				},
				preference: {},
				paymasterOptions: undefined,
			})
		})

		it('should create a provider with custom preference', () => {
			const params: CreateProviderOptions = {
				preference: {
					attribution: { auto: true },
				},
			}

			createStartaleAccountSDK(params).getProvider()

			expect(mockBaseAccountProvider).toHaveBeenCalledWith({
				metadata: {
					appName: 'App',
					appLogoUrl: '',
					appChainIds: [],
				},
				preference: {
					attribution: { auto: true },
				},
				paymasterOptions: undefined,
			})
		})

		it('should create a provider with paymaster options', () => {
			const params: CreateProviderOptions = {
				paymasterOptions: {
					1: { url: 'https://paymaster.example.com', id: 'pm-1' },
					137: { url: 'https://paymaster-polygon.example.com', id: 'pm-137' },
				},
			}

			createStartaleAccountSDK(params).getProvider()

			expect(mockBaseAccountProvider).toHaveBeenCalledWith(
				expect.objectContaining({
					paymasterOptions: {
						1: { url: 'https://paymaster.example.com', id: 'pm-1' },
						137: { url: 'https://paymaster-polygon.example.com', id: 'pm-137' },
					},
				}),
			)
		})
	})

	describe('Store configuration', () => {
		it('should set store configuration', () => {
			const params: CreateProviderOptions = {
				appName: 'Test App',
				preference: {},
				paymasterOptions: { 1: { url: 'https://paymaster.example.com', id: 'pm-1' } },
			}

			createStartaleAccountSDK(params).getProvider()

			expect(mockStore.config.set).toHaveBeenCalledWith({
				metadata: {
					appName: 'Test App',
					appLogoUrl: '',
					appChainIds: [],
				},
				preference: {},
				paymasterOptions: { 1: { url: 'https://paymaster.example.com', id: 'pm-1' } },
			})
		})

		it('should rehydrate store from storage', () => {
			createStartaleAccountSDK({}).getProvider()

			expect(mockStore.persist.rehydrate).toHaveBeenCalled()
		})
	})

	describe('Validation', () => {
		it('should validate preferences', () => {
			const preference = { telemetry: true }
			createStartaleAccountSDK({ preference }).getProvider()

			expect(mockValidatePreferences).toHaveBeenCalledWith(preference)
		})

		it('should check cross-origin opener policy', () => {
			createStartaleAccountSDK({}).getProvider()

			expect(mockCheckCrossOriginOpenerPolicy).toHaveBeenCalled()
		})
	})

	describe('Telemetry', () => {
		it('should load telemetry script when telemetry is not disabled', () => {
			createStartaleAccountSDK({
				preference: { telemetry: true },
			}).getProvider()

			expect(mockLoadTelemetryScript).toHaveBeenCalled()
		})

		it('should load telemetry script when telemetry is undefined (default)', () => {
			createStartaleAccountSDK({
				preference: {},
			}).getProvider()

			expect(mockLoadTelemetryScript).toHaveBeenCalled()
		})

		it('should not load telemetry script when telemetry is disabled', () => {
			createStartaleAccountSDK({
				preference: { telemetry: false },
			}).getProvider()

			expect(mockLoadTelemetryScript).not.toHaveBeenCalled()
		})
	})

	describe('Provider fallback behavior', () => {
		it('should use injected provider when getInjectedProvider returns a provider', () => {
			const mockInjectedProvider = {
				request: vi.fn(),
				isCoinbaseBrowser: true,
				type: 'injected',
			}
			mockGetInjectedProvider.mockReturnValue(mockInjectedProvider)

			const result = createStartaleAccountSDK({}).getProvider()

			expect(mockGetInjectedProvider).toHaveBeenCalled()
			expect(mockBaseAccountProvider).not.toHaveBeenCalled()
			expect(result).toBe(mockInjectedProvider)
		})

		it('should fallback to BaseAccountProvider when getInjectedProvider returns null', () => {
			mockGetInjectedProvider.mockReturnValue(null)

			const result = createStartaleAccountSDK({}).getProvider()

			expect(mockGetInjectedProvider).toHaveBeenCalled()
			expect(mockBaseAccountProvider).toHaveBeenCalledWith({
				metadata: {
					appName: 'App',
					appLogoUrl: '',
					appChainIds: [],
				},
				preference: {},
				paymasterOptions: undefined,
			})
			expect(result).toEqual({ mockProvider: true })
		})
	})

	describe('Integration', () => {
		it('should perform all setup steps in correct order', () => {
			const params: CreateProviderOptions = {
				appName: 'Integration Test',
				appLogoUrl: 'https://example.com/logo.png',
				appChainIds: [1, 137],
				preference: {
					telemetry: true,
				},
				paymasterOptions: {
					1: { url: 'https://paymaster.example.com', id: 'pm-1' },
				},
			}

			const result = createStartaleAccountSDK(params).getProvider()

			// Check store configuration
			expect(mockStore.config.set).toHaveBeenCalledWith({
				metadata: {
					appName: 'Integration Test',
					appLogoUrl: 'https://example.com/logo.png',
					appChainIds: [1, 137],
				},
				preference: {
					telemetry: true,
				},
				paymasterOptions: {
					1: { url: 'https://paymaster.example.com', id: 'pm-1' },
				},
			})

			// Check store rehydration
			expect(mockStore.persist.rehydrate).toHaveBeenCalled()

			// Check validation
			expect(mockCheckCrossOriginOpenerPolicy).toHaveBeenCalled()
			expect(mockValidatePreferences).toHaveBeenCalledWith({
				telemetry: true,
			})

			// Check telemetry
			expect(mockLoadTelemetryScript).toHaveBeenCalled()

			// Check provider creation
			expect(mockBaseAccountProvider).toHaveBeenCalledWith({
				metadata: {
					appName: 'Integration Test',
					appLogoUrl: 'https://example.com/logo.png',
					appChainIds: [1, 137],
				},
				preference: {
					telemetry: true,
				},
				paymasterOptions: {
					1: { url: 'https://paymaster.example.com', id: 'pm-1' },
				},
			})

			expect(result).toEqual({ mockProvider: true })
		})
	})

	describe('Edge cases', () => {
		it('should handle null app logo URL', () => {
			createStartaleAccountSDK({ appLogoUrl: null }).getProvider()

			expect(mockBaseAccountProvider).toHaveBeenCalledWith(
				expect.objectContaining({
					metadata: expect.objectContaining({
						appLogoUrl: '',
					}),
				}),
			)
		})

		it('should handle empty app chain IDs array', () => {
			createStartaleAccountSDK({ appChainIds: [] }).getProvider()

			expect(mockBaseAccountProvider).toHaveBeenCalledWith(
				expect.objectContaining({
					metadata: expect.objectContaining({
						appChainIds: [],
					}),
				}),
			)
		})

		it('should handle complex nested preference objects', () => {
			const complexPreference = {
				attribution: { dataSuffix: '0x1234567890123456' as `0x${string}` },
				telemetry: false,
				customProperty: 'custom value',
			}

			createStartaleAccountSDK({ preference: complexPreference }).getProvider()

			expect(mockValidatePreferences).toHaveBeenCalledWith(complexPreference)
			expect(mockBaseAccountProvider).toHaveBeenCalledWith(
				expect.objectContaining({
					preference: complexPreference,
				}),
			)
		})
	})

	describe('Iframe mode', () => {
		let originalParent: typeof window.parent

		function setupIframeMode() {
			Object.defineProperty(window, 'parent', {
				value: { postMessage: vi.fn() },
				writable: true,
				configurable: true,
			})
		}

		function teardownIframeMode() {
			Object.defineProperty(window, 'parent', {
				value: originalParent,
				writable: true,
				configurable: true,
			})
		}

		beforeEach(() => {
			vi.clearAllMocks()
			originalParent = window.parent
			mockBaseAccountProvider.mockImplementation(
				class {
					mockProvider = true
				},
			)
			mockGetInjectedProvider.mockReturnValue(null)
			mockFarcasterProvider.mockImplementation(
				class {
					mockFarcasterProvider = true
				},
			)
		})

		afterEach(() => {
			teardownIframeMode()
		})

		it('should use FarcasterProvider when embedded in iframe', () => {
			setupIframeMode()

			const result = createStartaleAccountSDK({}).getProvider()

			expect(mockFarcasterProvider).toHaveBeenCalled()
			expect(mockBaseAccountProvider).not.toHaveBeenCalled()
			expect(result).toEqual({ mockFarcasterProvider: true })
		})

		it('should not call getInjectedProvider in iframe mode', () => {
			setupIframeMode()

			createStartaleAccountSDK({}).getProvider()

			expect(mockGetInjectedProvider).not.toHaveBeenCalled()
		})

		it('should skip COOP check in iframe mode', () => {
			setupIframeMode()

			createStartaleAccountSDK({})

			expect(mockCheckCrossOriginOpenerPolicy).not.toHaveBeenCalled()
		})

		it('should use normal mode when not in iframe', () => {
			// window.parent === window by default in jsdom (not in iframe)
			createStartaleAccountSDK({}).getProvider()

			expect(mockFarcasterProvider).not.toHaveBeenCalled()
			expect(mockGetInjectedProvider).toHaveBeenCalled()
			expect(mockCheckCrossOriginOpenerPolicy).toHaveBeenCalled()
		})

		it('should still validate preferences in iframe mode', () => {
			setupIframeMode()

			const preference = { telemetry: true }
			createStartaleAccountSDK({ preference })

			expect(mockValidatePreferences).toHaveBeenCalledWith(preference)
		})

		it('should still load telemetry in iframe mode', () => {
			setupIframeMode()

			createStartaleAccountSDK({ preference: { telemetry: true } })

			expect(mockLoadTelemetryScript).toHaveBeenCalled()
		})
	})
})
