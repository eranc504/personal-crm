import { render, screen } from '@testing-library/preact';
import { App } from './app';

test('app is RTL with three tabs', () => {
  render(<App />);
  expect(document.documentElement.dir).toBe('rtl');
  expect(screen.getByRole('button', { name: 'היום' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'אנשי קשר' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'הגדרות' })).toBeTruthy();
});
