// node --test tools/social/photo.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { rightPage } from './photo.mjs';
const ok = (asked, title, description) => assert.equal(rightPage(asked, { title, description }), true, `${asked} -> ${title}`);
const no = (asked, title, description) => assert.equal(rightPage(asked, { title, description }), false, `${asked} -> ${title}`);
test('a forward to another subject is refused', () => { no('Acko', 'Acre, Israel', 'City in Israel'); });
test('a place, plant or name is refused even with the same title', () => {
  no('Apple', 'Apple', 'Fruit that grows on a tree'); no('Tata', 'Tata, Hungary', 'Town in Hungary'); no('Mahindra', 'Mahindra', 'Surname'); no('Ganges', 'Ganges', 'Major river in Asia');
});
test('people and brands are kept', () => {
  ok('Natarajan Chandrasekaran', 'Natarajan Chandrasekaran', 'Indian businessman'); ok('Jensen Huang', 'Jensen Huang', 'Taiwanese-American businessman (born 1963)');
  ok('OpenAI', 'OpenAI', 'American artificial intelligence company'); ok('Ola Electric', 'Ola Electric Mobility', 'Indian electric vehicle manufacturer');
  ok('Citigroup', 'Citigroup', 'American bank based in New York City'); ok('State Bank of India', 'State Bank of India', 'Indian public sector bank'); ok('Nestlé', 'Nestle', 'Swiss food company'); ok('Bharat Petroleum', 'Bharat Petroleum', 'State-owned oil company in India');
});
