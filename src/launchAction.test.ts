import { readLaunchAction } from './launchAction';

test('recognises the shortcut actions', () => {
  expect(readLaunchAction('?action=new-contact')).toBe('new-contact');
  expect(readLaunchAction('?action=quick-log')).toBe('quick-log');
});
test('ignores anything else', () => {
  expect(readLaunchAction('')).toBeNull();
  expect(readLaunchAction('?action=drop-table')).toBeNull();
});
