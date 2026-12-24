import '@testing-library/jest-dom/vitest'
import { configure } from '@testing-library/react'

// The whole suite runs in parallel; one second is too short for findBy* when the machine is busy.
configure({ asyncUtilTimeout: 3000 })

// jsdom has no matchMedia; the sidebar uses it to detect mobile screens.
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }),
})

// jsdom lacks the pointer capture and scrolling APIs that Radix Select calls.
Element.prototype.scrollIntoView = () => {}
Element.prototype.hasPointerCapture = () => false
Element.prototype.releasePointerCapture = () => {}

// jsdom has no ResizeObserver; Radix measures popovers and tooltips with it.
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
