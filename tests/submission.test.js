import test from "node:test";
import assert from "node:assert/strict";
import { submission, enqueue } from "../src/lib/submission.js";

test("retries reuse a submission ID, edits and different files do not", () => {
  const photo = {};
  const first = submission(null, {area:"A"}, photo);
  assert.equal(submission(first,{area:"A"},photo).id, first.id);
  assert.notEqual(submission(first,{area:"B"},photo).id, first.id);
  assert.notEqual(submission(first,{area:"A"},{}).id, first.id);
});
test("a failed local write is not success and retries cannot double queue", () => {
  const item = {submission_id:"test"};
  assert.equal(enqueue([],item,()=>false),null);
  const queue = enqueue([],item,()=>true);
  assert.equal(enqueue(queue,item,()=>assert.fail()).length,1);
});
