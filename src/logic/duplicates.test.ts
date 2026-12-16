import { findDuplicates } from './duplicates';
import { contact } from './fixtures';

const existing = [contact('1', { name: 'דנה כהן', phones: ['+972501234567'] }), contact('2', { name: 'Ron Levi' })];

test('matches by normalized phone', () => {
  expect(findDuplicates({ name: 'X', phones: ['050-123 4567'] }, existing).map((c) => c.resourceName)).toEqual(['people/1']);
});
test('matches by exact trimmed name, case-insensitive', () => {
  expect(findDuplicates({ name: ' ron levi ', phones: [] }, existing).map((c) => c.resourceName)).toEqual(['people/2']);
});
test('no match for a new person, and empty phones never match', () => {
  expect(findDuplicates({ name: 'חדש', phones: ['0521111111'] }, existing)).toEqual([]);
  expect(findDuplicates({ name: 'חדש', phones: [''] }, [contact('3', { phones: [''] })])).toEqual([]);
});
