import { describe, expect, it } from "vitest";
import {
  AXIOS_TIMEOUT_MS,
  COOKIE_NAME,
  NOT_ADMIN_ERR_MSG,
  OAUTH_STATE_COOKIE,
  ONE_YEAR_MS,
  UNAUTHED_ERR_MSG,
  decodeOAuthState,
  encodeOAuthState,
} from "../shared/const";

describe("shared constants", () => {
  it("exposes stable app values", () => {
    expect(COOKIE_NAME).toBe("app_session_id");
    expect(ONE_YEAR_MS).toBe(1000 * 60 * 60 * 24 * 365);
    expect(AXIOS_TIMEOUT_MS).toBe(30_000);
    expect(UNAUTHED_ERR_MSG).toBe("Please login (10001)");
    expect(NOT_ADMIN_ERR_MSG).toBe(
      "You do not have required permission (10002)"
    );
    expect(OAUTH_STATE_COOKIE).toBe("__Host-oauth_state");
  });

  it("round-trips OAuth state with and without a nonce", () => {
    const withNonce = {
      redirectUri: "https://example.test/callback",
      nonce: "abc",
    };
    expect(decodeOAuthState(encodeOAuthState(withNonce))).toEqual(withNonce);
    expect(
      decodeOAuthState(
        encodeOAuthState({ redirectUri: "https://example.test/callback" })
      )
    ).toEqual({ redirectUri: "https://example.test/callback" });
  });

  it("decodes legacy state that is only a redirect URI", () => {
    const legacy = btoa("https://example.test/callback");
    expect(decodeOAuthState(legacy)).toEqual({
      redirectUri: "https://example.test/callback",
    });
  });

  it("returns a fallback for malformed state", () => {
    expect(decodeOAuthState("%%not-base64%%")).toEqual({ redirectUri: "" });

    const invalidJson = btoa("{not-json");
    expect(decodeOAuthState(invalidJson)).toEqual({
      redirectUri: "{not-json",
    });

    const missingRedirect = btoa(JSON.stringify({ nonce: "abc" }));
    expect(decodeOAuthState(missingRedirect)).toEqual({
      redirectUri: JSON.stringify({ nonce: "abc" }),
    });
  });
});
