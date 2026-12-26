import { observeAvailableElements } from './sidebarFooterObserver';

describe('shared footer resize observation', () => {
  it('handles the initial render before the footer exists and observes it after mounting', () => {
    const observer = { observe: jest.fn() };
    const sidebar = document.createElement('aside');
    const header = document.createElement('header');
    const footer = document.createElement('div');
    const tabbar = document.createElement('nav');

    observeAvailableElements(observer, [sidebar, header, null, null]);
    expect(observer.observe.mock.calls.map(([node]) => node)).toEqual([sidebar, header]);

    observer.observe.mockClear();
    observeAvailableElements(observer, [sidebar, header, footer, tabbar]);
    expect(observer.observe.mock.calls.map(([node]) => node)).toEqual([sidebar, header, footer, tabbar]);
  });

  it('works on platforms without ResizeObserver', () => {
    expect(() => observeAvailableElements(null, [null])).not.toThrow();
  });
});
