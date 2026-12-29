import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import AvatarBuilder from './AvatarBuilder';
import { ProfilePageShell } from './ProfilePageShell';

jest.mock('../firebase', () => ({ db: {}, storage: {}, auth: {} }));
jest.mock('firebase/storage', () => ({ ref: jest.fn(), uploadBytes: jest.fn(), getDownloadURL: jest.fn(), deleteObject: jest.fn() }));
jest.mock('firebase/firestore', () => ({ doc: jest.fn(), updateDoc: jest.fn() }));
jest.mock('firebase/auth', () => ({ updateProfile: jest.fn() }));
jest.mock('@dicebear/core', () => ({ createAvatar: () => ({ toString: () => '<svg />' }) }));
jest.mock('@dicebear/collection', () => ({ adventurer: {} }));
jest.mock('./SafeSvgImage', () => function MockAvatar() { return <span data-testid="avatar-preview" />; });

test('avatarmaker is een pagina met werkende categorieën en terugknop', () => {
  window.IS_REACT_ACT_ENVIRONMENT = true;
  const node = document.createElement('div');
  document.body.appendChild(node);
  const root = createRoot(node);
  const onBack = jest.fn();
  act(() => root.render(
    <ProfilePageShell titleId="avatar-builder-title" title="Avatar maken" description="Avatar bewerken" onBack={onBack} scrollContent>
      <AvatarBuilder uid="user" onSave={jest.fn()} />
    </ProfilePageShell>,
  ));
  expect(node.querySelector('h2').textContent).toBe('Avatar maken');
  expect(node.querySelector('[role="dialog"]')).toBeNull();
  expect(node.querySelector('.profile-page-scroll-content [data-testid="avatar-preview"]')).not.toBeNull();
  const findButton = (text) => Array.from(node.querySelectorAll('button')).find((button) => button.textContent === text);
  act(() => findButton('Ogen').click());
  expect(findButton('Ogen').getAttribute('aria-pressed')).toBe('true');
  expect(findButton('Stijl 1')).toBeTruthy();
  expect(findButton('Opslaan als profielfoto')).toBeTruthy();
  act(() => node.querySelector('[aria-label="Terug"]').click());
  expect(onBack).toHaveBeenCalledTimes(1);
  act(() => root.unmount());
  node.remove();
  delete window.IS_REACT_ACT_ENVIRONMENT;
});
