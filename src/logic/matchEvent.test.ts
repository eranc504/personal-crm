import { matchEvent } from './matchEvent';
import { contact } from './fixtures';

const cs = [contact('1', { name: 'דנה כהן', emails: ['Dana@x.com'] }), contact('2', { name: 'רון לוי' }), contact('3', { name: 'רון' }), contact('4', { name: 'Tom Lee' })];
const ids = (title: string, emails: string[] = []) => matchEvent({ title, emails }, cs).map((c) => c.resourceName);

test('matches attendees by email, ignoring case', () => expect(ids('סטטוס', ['dana@x.com'])).toEqual(['people/1']));
test('matches a full name in the title, with a Hebrew prefix letter or English case', () => {
  expect(ids('קפה עם רון לוי')).toEqual(['people/2']);
  expect(ids('שיחה לדנה כהן, ורון לוי')).toEqual(['people/1', 'people/2']);
  expect(ids('call tom lee')).toEqual(['people/4']);
});
test('does not guess from one-word names or partial words', () => {
  expect(ids('פגישה עם רון')).toEqual([]);
  expect(ids('רון לוינסון')).toEqual([]);
});
test('a contact matched both ways appears once', () => expect(ids('דנה כהן', ['dana@x.com'])).toEqual(['people/1']));
