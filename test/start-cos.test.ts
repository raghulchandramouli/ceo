import assert from "node:assert/strict";
import { test } from "node:test";
import { startCos } from "../src/start.ts";
import { createMockAgent } from "./support/mock-agent.ts";
import { testConfig } from "./support/test-config.ts";

test("a turn submitted to COS booted by startCos completes", async (t) => {
  const config = testConfig({ allowUnauthenticatedCore: true, runWaitMs: 10_000 });
  const cos = await startCos(config, { agent: createMockAgent() });
  t.after(() => cos.stop());
  const conversation = { kind: "dm" as const, threadRef: "start-cos" };
  const result = await cos.built.app.turn({
    surface: "test",
    actor: { externalId: "U1" },
    conversation,
    text: "hello",
  });
  assert.equal(result.status, "ok", result.reason);
});
