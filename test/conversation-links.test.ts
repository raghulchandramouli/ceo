import test from "node:test";
import assert from "node:assert/strict";
import { conversationWebUrl } from "../src/util/conversation-links.ts";

test("conversation links keep the public base path and encode the session id", () => {
  assert.equal(
    conversationWebUrl("https://portal.example/cos///", "session /?#"),
    "https://portal.example/cos/s/session%20%2F%3F%23",
  );
  for (const unsafe of [
    undefined,
    "portal.example",
    "ftp://portal.example/cos",
    "https://user:secret@portal.example/cos",
    "https://portal.example/cos?tenant=one",
    "https://portal.example/cos#conversation",
  ])
    assert.equal(conversationWebUrl(unsafe, "s1"), undefined);
});
