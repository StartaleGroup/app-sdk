import '@testing-library/jest-dom/vitest'
import indexeddb from 'fake-indexeddb'

globalThis.indexedDB = indexeddb
