import { describe, expect, it } from "vitest";
import {
  BadRequestError,
  ForbiddenError,
  HttpError,
  NotFoundError,
  UnauthorizedError,
} from "../shared/_core/errors";

describe("shared HTTP errors", () => {
  it("constructs an HttpError with a status code", () => {
    const error = new HttpError(418, "teapot");
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("HttpError");
    expect(error.statusCode).toBe(418);
    expect(error.message).toBe("teapot");
  });

  it("builds convenience errors for common status codes", () => {
    expect(BadRequestError("bad")).toMatchObject({
      statusCode: 400,
      message: "bad",
    });
    expect(UnauthorizedError("auth")).toMatchObject({
      statusCode: 401,
      message: "auth",
    });
    expect(ForbiddenError("forbidden")).toMatchObject({
      statusCode: 403,
      message: "forbidden",
    });
    expect(NotFoundError("missing")).toMatchObject({
      statusCode: 404,
      message: "missing",
    });
  });
});
