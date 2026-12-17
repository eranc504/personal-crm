import { filterVisible } from './visibility';
import { contact } from './fixtures';

const a = contact('a', { labels: ['לא בשימוש'] });
const b = contact('b', { labels: ['לא בשימוש', 'לקוחות'] });
const c = contact('c', { labels: ['לקוחות'] });
const d = contact('d', { labels: [] });
const all = [a, b, c, d];
const ids = (r: typeof all) => r.map((x) => x.resourceName.replace('people/', ''));

test('nothing hidden by default', () => {
  expect(ids(filterVisible(all, { hiddenLabels: [], hideUnlabeled: false }))).toEqual(['a', 'b', 'c', 'd']);
});
test('a contact with only hidden labels disappears, one with any visible label stays', () => {
  expect(ids(filterVisible(all, { hiddenLabels: ['לא בשימוש'], hideUnlabeled: false }))).toEqual(['b', 'c', 'd']);
});
test('contacts without a label can be hidden separately', () => {
  expect(ids(filterVisible(all, { hiddenLabels: [], hideUnlabeled: true }))).toEqual(['a', 'b', 'c']);
});
test('hiding every label and unlabeled leaves nothing', () => {
  expect(filterVisible(all, { hiddenLabels: ['לא בשימוש', 'לקוחות'], hideUnlabeled: true })).toEqual([]);
});
test('a label that is not in the hidden list but unknown to prefs is visible (new labels show up)', () => {
  expect(ids(filterVisible([contact('n', { labels: ['חדשה'] })], { hiddenLabels: ['ישנה'], hideUnlabeled: false }))).toEqual(['n']);
});
