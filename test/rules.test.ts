import { describe, it, expect } from "vitest";
import { rules, advisories } from "../src/rules.js";

describe("rule table", () => {
  it("has unique ids", () => {
    const ids = rules.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("compiles every pattern as a valid regex", () => {
    for (const r of rules) {
      for (const p of r.patterns) {
        expect(() => new RegExp(p, "g")).not.toThrow();
      }
    }
  });

  it("keeps severity consistent with lifecycle kind", () => {
    for (const r of rules) {
      if (r.kind === "removed") expect(r.severity).toBe("error");
      else expect(r.severity).toBe("warning");
    }
  });

  it("gives every rule a SEP, summary, and migration guidance", () => {
    for (const r of rules) {
      expect(r.sep).toMatch(/^(SEP-\d+|PR #\d+)$/);
      expect(r.summary.length).toBeGreaterThan(0);
      expect(r.replacement.length).toBeGreaterThan(0);
      expect(r.patterns.length).toBeGreaterThan(0);
    }
  });

  it("links rules to the released specification", () => {
    for (const rule of rules) {
      expect(rule.docs).not.toContain("/draft/");
    }
  });

  it("uses released specification wording in rules and advisories", () => {
    expect(JSON.stringify({ rules, advisories })).not.toMatch(/release candidate|\bRC\b|final-spec/i);
  });

  it("describes the ended HTTP+SSE deprecation window", () => {
    const transport = rules.find((r) => r.id === "mcp-2596-http-sse-transport");
    expect(transport?.replacement).toBe(
      "Migrate to the Streamable HTTP transport. Its three-month window under SEP-2596 has ended, so the next specification version can remove it. See the deprecated features registry (modelcontextprotocol.io/specification/2026-07-28/deprecated).",
    );
  });

  it("distinguishes draft renumbering from removed error codes", () => {
    const renumbering = advisories.find((a) => a.title === "Error code renumbering");
    expect(renumbering?.sep).toBe("2026-07-28 changelog");
    expect(renumbering?.detail).toMatch(/^This change only affects code written against an earlier draft/);
    const missingResource = rules.find((r) => r.id === "mcp-2164-error-32002");
    expect(missingResource?.replacement).toContain("manual review list");
    const elicitation = rules.find((r) => r.id === "mcp-2322-error-32042");
    expect(elicitation?.replacement).toContain("now uses the Multi Round-Trip Requests (MRTR) pattern");
  });

  it("exposes non-detectable advisories", () => {
    expect(advisories.length).toBeGreaterThan(0);
    for (const a of advisories) {
      expect(a.title.length).toBeGreaterThan(0);
      expect(a.detail.length).toBeGreaterThan(0);
    }
  });
});
