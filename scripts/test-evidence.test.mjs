import test from "node:test";
import assert from "node:assert/strict";
import { caseResults, automatedRunStatus } from "./test-evidence.mjs";
const definition = {
  id: "TC-TEST-001",
  title: "report integrity",
  method: "automated",
  automation: { file: "tests/a.mjs", names: ["one", "two"] },
};
const event = (name, status = "PASSED", file = "tests/a.mjs") => ({
  name,
  status,
  file,
});
const catalog = { cases: [definition] };

test("evidence requires every named test from the owning file", () => {
  assert.equal(
    caseResults(catalog, [event("one"), event("two")])[0].status,
    "PASSED",
  );
  assert.equal(
    caseResults(catalog, [
      event("one"),
      event("two", "PASSED", "tests/other.mjs"),
    ])[0].status,
    "INCONCLUSIVE",
  );
  assert.equal(
    caseResults(catalog, [event("one", "PASSED", "tests/other.mjs")])[0].status,
    "NOT_RUN",
  );
});
test("skipped duplicate and failed evidence cannot be reported as a pass", () => {
  for (const events of [
    [event("one"), event("two", "SKIPPED")],
    [event("one"), event("one")],
  ])
    assert.equal(caseResults(catalog, events)[0].status, "INCONCLUSIVE");
  assert.equal(
    caseResults(catalog, [event("one"), event("two", "FAILED")])[0].status,
    "FAILED",
  );
});
test("manual and blocked cases never inherit an automated pass", () => {
  const result = caseResults(
    {
      cases: [
        { ...definition, method: "manual" },
        {
          ...definition,
          id: "TC-TEST-002",
          method: "blocked",
          blocker: "provider missing",
        },
      ],
    },
    [event("one"), event("two")],
  );
  assert.deepEqual(
    result.map((c) => c.status),
    ["NOT_RUN", "BLOCKED"],
  );
});
test("a zero exit cannot hide missing reports changed source skipped tests or an empty run", () => {
  const good = {
    exitCode: 0,
    summary: { counts: { tests: 2, failed: 0 } },
    cases: caseResults(catalog, [event("one"), event("two")]),
    inputsUnchanged: true,
    artifactsPresent: true,
  };
  assert.equal(automatedRunStatus(good), "PASSED");
  for (const update of [
    { inputsUnchanged: false },
    { artifactsPresent: false },
    { summary: null },
    { summary: { counts: { tests: 0 } } },
    { summary: { counts: { tests: 2, skipped: 1 } } },
    { summary: { counts: { tests: 2, todo: 1 } } },
    { summary: { counts: { tests: 2, cancelled: 1 } } },
    { cases: [{ method: "automated", status: "NOT_RUN" }] },
  ])
    assert.equal(automatedRunStatus({ ...good, ...update }), "INCONCLUSIVE");
  assert.equal(automatedRunStatus({ ...good, exitCode: 1 }), "FAILED");
});
