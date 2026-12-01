import { test } from 'node:test';
import assert from 'node:assert/strict';
import { patchById } from '../lib/cms/patchById.ts';

test('patches only the item with the matching id', () => {
  // Arrange
  const items = [
    { id: 'a', image: '', title: 'A' },
    { id: 'b', image: '', title: 'B' },
  ];

  // Act
  const result = patchById(items, 'b', { image: '/x.png' });

  // Assert
  assert.deepEqual(result, [
    { id: 'a', image: '', title: 'A' },
    { id: 'b', image: '/x.png', title: 'B' },
  ]);
});

test('does not mutate the input list or its items', () => {
  // Arrange
  const items = [{ id: 'a', image: '' }];

  // Act
  const result = patchById(items, 'a', { image: '/x.png' });

  // Assert
  assert.equal(items[0].image, '');
  assert.notEqual(result, items);
  assert.notEqual(result[0], items[0]);
});

test('returns an unchanged copy when no id matches', () => {
  // Arrange
  const items = [{ id: 'a', image: 'old' }];

  // Act
  const result = patchById(items, 'missing', { image: '/x.png' });

  // Assert
  assert.deepEqual(result, [{ id: 'a', image: 'old' }]);
});

test('keeps edits from other fields when a patch is applied by id', () => {
  // Arrange: a text edit made after an upload started, then the upload finishes.
  const latest = [{ id: 'a', image: '', title: 'Edited while uploading' }];

  // Act
  const result = patchById(latest, 'a', { image: '/uploaded.png' });

  // Assert
  assert.deepEqual(result, [{ id: 'a', image: '/uploaded.png', title: 'Edited while uploading' }]);
});
