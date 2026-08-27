import test from "node:test";
import assert from "node:assert/strict";
import { createPinnedLookup } from "../src/fetch-page.js";

test("pinned DNS lookup supports both modern array and legacy callback shapes", async () => {
  const selected = { address: "93.184.216.34", family: 4 };
  const lookup = createPinnedLookup(selected);

  await new Promise((resolve, reject) => {
    lookup("example.com", { all: true }, (error, addresses) => {
      try {
        assert.equal(error, null);
        assert.deepEqual(addresses, [selected]);
        resolve();
      } catch (assertionError) {
        reject(assertionError);
      }
    });
  });

  await new Promise((resolve, reject) => {
    lookup("example.com", {}, (error, address, family) => {
      try {
        assert.equal(error, null);
        assert.equal(address, selected.address);
        assert.equal(family, selected.family);
        resolve();
      } catch (assertionError) {
        reject(assertionError);
      }
    });
  });
});
