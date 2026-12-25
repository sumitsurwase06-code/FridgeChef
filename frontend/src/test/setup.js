import '@testing-library/jest-dom';

// Browser API stubs for jsdom
class MockIntersectionObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

window.IntersectionObserver = MockIntersectionObserver;

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }),
});

// jsdom lacks native dialog methods. Browser tests exercise the real implementation.
const dialog = window.HTMLDialogElement.prototype;
dialog.showModal ??= function () { this.open = true; };
dialog.close ??= function () { this.open = false; };
