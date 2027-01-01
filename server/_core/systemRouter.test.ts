import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./context";

const { notifyOwnerMock } = vi.hoisted(() => ({ notifyOwnerMock: vi.fn() }));

vi.mock("./notification", () => ({ notifyOwner: notifyOwnerMock }));

import { systemRouter } from "./systemRouter";

const baseUser = {
  id: 1,
  openId: "user-1",
  email: "user@example.test",
  name: "User",
  loginMethod: "email",
  role: "user" as const,
  createdAt: new Date(),
  updatedAt: new Date(),
  lastSignedIn: new Date(),
};

function context(user: TrpcContext["user"]): TrpcContext {
  return {
    user,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: vi.fn() } as TrpcContext["res"],
  };
}

describe("systemRouter", () => {
  beforeEach(() => {
    notifyOwnerMock.mockReset();
  });

  it("reports health for valid timestamps", async () => {
    const caller = systemRouter.createCaller(context(null));
    await expect(caller.health({ timestamp: 0 })).resolves.toEqual({
      ok: true,
    });
    await expect(caller.health({ timestamp: 123 })).resolves.toEqual({
      ok: true,
    });
  });

  it("rejects negative health timestamps", async () => {
    const caller = systemRouter.createCaller(context(null));
    await expect(caller.health({ timestamp: -1 })).rejects.toBeDefined();
  });

  it("validates notification input", async () => {
    const caller = systemRouter.createCaller(
      context({ ...baseUser, role: "admin" })
    );
    await expect(
      caller.notifyOwner({ title: "", content: "hello" })
    ).rejects.toBeDefined();
    await expect(
      caller.notifyOwner({ title: "hello", content: "" })
    ).rejects.toBeDefined();
  });

  it("requires an admin to notify the owner", async () => {
    await expect(
      systemRouter
        .createCaller(context(null))
        .notifyOwner({ title: "Title", content: "Body" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      systemRouter
        .createCaller(context(baseUser))
        .notifyOwner({ title: "Title", content: "Body" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(notifyOwnerMock).not.toHaveBeenCalled();
  });

  it("returns whether an admin notification was delivered", async () => {
    const admin = { ...baseUser, role: "admin" as const };
    notifyOwnerMock.mockResolvedValueOnce(true);
    await expect(
      systemRouter
        .createCaller(context(admin))
        .notifyOwner({ title: " Title ", content: " Body " })
    ).resolves.toEqual({ success: true });
    expect(notifyOwnerMock).toHaveBeenCalledWith({
      title: " Title ",
      content: " Body ",
    });

    notifyOwnerMock.mockResolvedValueOnce(false);
    await expect(
      systemRouter
        .createCaller(context(admin))
        .notifyOwner({ title: "Title", content: "Body" })
    ).resolves.toEqual({ success: false });
  });
});
