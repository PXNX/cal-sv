import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { envMock } = vi.hoisted(() => ({
  envMock: { forgeApiUrl: "", forgeApiKey: "" },
}));

vi.mock("./env", () => ({ ENV: envMock }));

import { notifyOwner } from "./notification";

describe("notifyOwner", () => {
  beforeEach(() => {
    envMock.forgeApiUrl = "https://forge.example.test";
    envMock.forgeApiKey = "secret-key";
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("rejects empty titles and content", async () => {
    await expect(
      notifyOwner({ title: "   ", content: "hello" })
    ).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: "Notification title is required.",
    });
    await expect(
      notifyOwner({ title: "Hello", content: "  " })
    ).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: "Notification content is required.",
    });
  });

  it("rejects payloads over the size limits", async () => {
    await expect(
      notifyOwner({ title: "x".repeat(1201), content: "hello" })
    ).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: "Notification title must be at most 1200 characters.",
    });
    await expect(
      notifyOwner({ title: "Hello", content: "x".repeat(20001) })
    ).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: "Notification content must be at most 20000 characters.",
    });
  });

  it("requires the forge URL and API key", async () => {
    envMock.forgeApiUrl = "";
    await expect(
      notifyOwner({ title: "Hello", content: "World" })
    ).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
      message: "Notification service URL is not configured.",
    });

    envMock.forgeApiUrl = "https://forge.example.test/";
    envMock.forgeApiKey = "";
    await expect(
      notifyOwner({ title: "Hello", content: "World" })
    ).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
      message: "Notification service API key is not configured.",
    });
  });

  it("trims and sends the notification payload", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      notifyOwner({ title: "  Update  ", content: "  Body text  " })
    ).resolves.toBe(true);

    expect(fetchMock).toHaveBeenCalledWith(
      "https://forge.example.test/webdevtoken.v1.WebDevService/SendNotification",
      {
        method: "POST",
        headers: {
          accept: "application/json",
          authorization: "Bearer secret-key",
          "content-type": "application/json",
          "connect-protocol-version": "1",
        },
        body: JSON.stringify({ title: "Update", content: "Body text" }),
      }
    );
  });

  it("returns false when the service rejects the request", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      statusText: "Server Error",
      text: vi.fn().mockResolvedValue("upstream failure"),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      notifyOwner({ title: "Hello", content: "World" })
    ).resolves.toBe(false);
    expect(console.warn).toHaveBeenCalledWith(
      "[Notification] Failed to notify owner (500 Server Error): upstream failure"
    );
  });

  it("returns false when the error response has no body", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 502,
      statusText: "Bad Gateway",
      text: vi.fn().mockRejectedValue(new Error("body unavailable")),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      notifyOwner({ title: "Hello", content: "World" })
    ).resolves.toBe(false);
    expect(console.warn).toHaveBeenCalledWith(
      "[Notification] Failed to notify owner (502 Bad Gateway)"
    );
  });

  it("returns false when the network request fails", async () => {
    const error = new Error("network down");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(error));

    await expect(
      notifyOwner({ title: "Hello", content: "World" })
    ).resolves.toBe(false);
    expect(console.warn).toHaveBeenCalledWith(
      "[Notification] Error calling notification service:",
      error
    );
  });
});
