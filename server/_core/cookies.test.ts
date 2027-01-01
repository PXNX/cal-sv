import type { Request } from "express";
import { describe, expect, it } from "vitest";
import { getSessionCookieOptions } from "./cookies";

function request(protocol: string, forwarded?: string | string[]) {
  return {
    protocol,
    headers: forwarded === undefined ? {} : { "x-forwarded-proto": forwarded },
  } as unknown as Request;
}

describe("getSessionCookieOptions", () => {
  it("returns hardened defaults for secure requests", () => {
    expect(getSessionCookieOptions(request("https"))).toEqual({
      httpOnly: true,
      path: "/",
      sameSite: "none",
      secure: true,
    });
  });

  it("does not mark plain HTTP requests as secure", () => {
    expect(getSessionCookieOptions(request("http")).secure).toBe(false);
  });

  it("uses the forwarded protocol header", () => {
    expect(getSessionCookieOptions(request("http", "https")).secure).toBe(true);
    expect(
      getSessionCookieOptions(request("http", ["http", "https"])).secure
    ).toBe(true);
    expect(getSessionCookieOptions(request("http", "http, HTTPS")).secure).toBe(
      true
    );
  });

  it("treats non-https forwarded protocols as insecure", () => {
    expect(getSessionCookieOptions(request("http", "http")).secure).toBe(false);
    expect(
      getSessionCookieOptions(request("http", ["http", "ws"])).secure
    ).toBe(false);
  });
});
