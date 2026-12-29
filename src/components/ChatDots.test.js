import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ChatDots } from './Icons';

test('het Chats-icoon bevat drie stippen en geen logotegel', () => {
  const markup = renderToStaticMarkup(<ChatDots size={26} aria-hidden="true" />);
  const container = document.createElement('div');
  container.innerHTML = markup;
  expect(container.querySelectorAll('circle')).toHaveLength(3);
  expect(container.querySelector('rect')).toBeNull();
});
