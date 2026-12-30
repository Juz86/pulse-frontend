import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import SettingsProfileName from './SettingsProfileName';

describe('weergavenaam op de instellingenkaart', () => {
  let node;
  let root;
  let save;
  const render = (editable) => act(() => root.render(<SettingsProfileName name="Kamilah" editable={editable} busy={false} onSave={save} />));
  const setInput = (value) => {
    const input = document.querySelector('.settings-name-dialog input');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    act(() => { setter.call(input, value); input.dispatchEvent(new Event('input', { bubbles: true })); });
  };

  beforeEach(() => {
    window.IS_REACT_ACT_ENVIRONMENT = true;
    node = document.createElement('div');
    document.body.appendChild(node);
    root = createRoot(node);
    save = jest.fn().mockResolvedValue(true);
  });
  afterEach(() => {
    act(() => root.unmount());
    node.remove();
    delete window.IS_REACT_ACT_ENVIRONMENT;
  });

  test('een ouderaccount toont de naam zonder potlood', () => {
    render(false);
    expect(node.textContent).toBe('Kamilah');
    expect(node.querySelector('[aria-label="Weergavenaam wijzigen"]')).toBeNull();
  });

  test('een kindaccount kan een gewijzigde naam opslaan', async () => {
    render(true);
    act(() => node.querySelector('[aria-label="Weergavenaam wijzigen"]').click());
    expect(document.querySelector('[role="dialog"]').getAttribute('aria-labelledby')).toBe('settings-name-dialog-title');
    expect(document.activeElement).toBe(document.querySelector('.settings-name-dialog input'));
    expect(document.querySelector('.settings-name-dialog input').value).toBe('');
    expect(document.querySelector('.settings-name-dialog input').placeholder).toBe('Kamilah');
    expect(document.querySelector('[aria-label="Weergavenaam opslaan"]').disabled).toBe(true);
    setInput('  Nieuwe naam  ');
    expect(document.querySelector('[aria-label="Weergavenaam opslaan"]').disabled).toBe(false);
    await act(async () => { document.querySelector('[aria-label="Weergavenaam opslaan"]').click(); });
    expect(save).toHaveBeenCalledWith('Nieuwe naam');
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });

  test('sluiten zonder opslaan bewaart de oorspronkelijke naam', () => {
    render(true);
    act(() => node.querySelector('[aria-label="Weergavenaam wijzigen"]').click());
    setInput('Andere naam');
    act(() => document.querySelector('.settings-name-dialog [aria-label="Sluiten"]').click());
    expect(save).not.toHaveBeenCalled();
    expect(node.textContent).toBe('Kamilah');
  });

  test('laat de invoer staan als opslaan mislukt', async () => {
    save.mockResolvedValue(false);
    render(true);
    act(() => node.querySelector('[aria-label="Weergavenaam wijzigen"]').click());
    setInput('Andere naam');
    await act(async () => { document.querySelector('[aria-label="Weergavenaam opslaan"]').click(); });
    expect(document.querySelector('.settings-name-dialog input').value).toBe('Andere naam');
    expect(document.querySelector('[role="alert"]').textContent).toContain('niet gelukt');
  });

  test('Android-terug sluit het venster zonder de onderliggende pagina te sluiten', () => {
    render(true);
    act(() => node.querySelector('[aria-label="Weergavenaam wijzigen"]').click());
    const detail = { handled: false };
    act(() => window.dispatchEvent(new CustomEvent('pulse:sidebar-back', { detail })));
    expect(detail.handled).toBe(true);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(node.textContent).toBe('Kamilah');
  });

  test('een groepsbeheerder wijzigt de groepsnaam in dezelfde melding', async () => {
    act(() => root.render(<SettingsProfileName variant="group" name="Familie" editable onSave={save} />));
    act(() => node.querySelector('[aria-label="Groepsnaam wijzigen"]').click());
    const input = document.querySelector('[aria-label="Groepsnaam"]');
    expect(input.value).toBe('');
    expect(input.placeholder).toBe('Familie');
    expect(input.maxLength).toBe(50);
    expect(document.querySelector('[aria-label="Groepsnaam opslaan"]').disabled).toBe(true);
    setInput('Nieuwe groep');
    await act(async () => { document.querySelector('[aria-label="Groepsnaam opslaan"]').click(); });
    expect(save).toHaveBeenCalledWith('Nieuwe groep');
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });

  test('een groepslid zonder beheerdersrechten ziet geen wijzigknop', () => {
    act(() => root.render(<SettingsProfileName variant="group" name="Familie" editable={false} onSave={save} />));
    expect(node.querySelector('#group-info-title').textContent).toBe('Familie');
    expect(node.querySelector('[aria-label="Groepsnaam wijzigen"]')).toBeNull();
  });

  test('bij een mislukte groepsnaamwijziging blijft de invoer beschikbaar', async () => {
    save.mockResolvedValue(false);
    act(() => root.render(<SettingsProfileName variant="group" name="Familie" editable onSave={save} />));
    act(() => node.querySelector('[aria-label="Groepsnaam wijzigen"]').click());
    setInput('Nieuwe groep');
    await act(async () => { document.querySelector('[aria-label="Groepsnaam opslaan"]').click(); });
    expect(document.querySelector('[aria-label="Groepsnaam"]').value).toBe('Nieuwe groep');
    expect(document.querySelector('[role="alert"]').textContent).toContain('niet gelukt');
    expect(node.querySelector('#group-info-title').textContent).toBe('Familie');
  });
});
