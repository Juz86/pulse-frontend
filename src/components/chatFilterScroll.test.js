import { revealChatFilter } from './chatFilterScroll';

describe('chatfilters zichtbaar maken', () => {
  const row = { clientLeft: 0, clientWidth: 300, getBoundingClientRect: () => ({ left: 0 }), scrollBy: jest.fn() };
  const button = (left, right) => ({ parentElement: row, getBoundingClientRect: () => ({ left, right }) });

  beforeEach(() => row.scrollBy.mockClear());

  test('schuift een deels verborgen filter rechts in beeld', () => {
    revealChatFilter(button(270, 350));
    expect(row.scrollBy).toHaveBeenCalledWith({ left: 58, behavior: 'smooth' });
  });

  test('schuift een deels verborgen filter links in beeld', () => {
    revealChatFilter(button(-20, 60));
    expect(row.scrollBy).toHaveBeenCalledWith({ left: -28, behavior: 'smooth' });
  });

  test('laat een volledig zichtbare filter staan', () => {
    revealChatFilter(button(20, 100));
    expect(row.scrollBy).not.toHaveBeenCalled();
  });
});
