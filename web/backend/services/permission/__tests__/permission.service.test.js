import { can, RANK } from '../permission.service.js';

describe('Permission Service Tests', () => {
  test('RANK mapping values', () => {
    expect(RANK.none).toBe(0);
    expect(RANK.view).toBe(1);
    expect(RANK.edit).toBe(2);
    expect(RANK.full).toBe(3);
    expect(RANK.admin).toBe(4);
  });

  test('can() rank comparison logic', () => {
    expect(can('view', 'edit')).toBe(false);
    expect(can('edit', 'view')).toBe(true);
    expect(can('full', 'edit')).toBe(true);
    expect(can('admin', 'full')).toBe(true);
    expect(can('none', 'view')).toBe(false);
    expect(can('admin', 'admin')).toBe(true);
  });
});
