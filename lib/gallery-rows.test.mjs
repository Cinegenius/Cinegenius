import assert from "node:assert/strict";
import test from "node:test";
import { galleryRowSizes } from "./gallery-rows.ts";

test("every web gallery size balances the final row without skipping or duplicating photos", () => {
  for (const columns of [2, 3, 4, 6]) {
    for (let count = 0; count <= 48; count++) {
      const rows = galleryRowSizes(count, columns);
      assert.equal(rows.reduce((sum, n) => sum + n, 0), count);
      assert.ok(rows.every(n => n > 0 && n <= columns));
      assert.ok(Math.max(...rows) - Math.min(...rows) <= 1);
    }
  }
  assert.deepEqual(galleryRowSizes(7,6), [4,3]);
  assert.deepEqual(galleryRowSizes(48,6), Array(8).fill(6));
});
