/**
 * Helpers for API route handlers: consistent responses, auth guards,
 * rate limiting and Zod validation.
 */
import { NextResponse } from "next/server";
import { ZodError, type ZodSchema } from "zod";
import { auth } from "@/auth";
import { rateLimit, clientKey } from "./rate-limit";

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json({ success: true, data }, init);
}

export function created<T>(data: T) {
  return NextResponse.json({ success: true, data }, { status: 201 });
}

export function fail(message: string, status = 400, extra?: unknown) {
  return NextResponse.json(
    { success: false, error: message, ...(extra ? { details: extra } : {}) },
    { status },
  );
}

export class ApiError extends Error {
  constructor(
    public message: string,
    public status = 400,
  ) {
    super(message);
  }
}

/** Require an authenticated session; returns the userId or throws ApiError(401). */
export async function requireUser(): Promise<{ id: string; role: string; email: string }> {
  const session = await auth();
  if (!session?.user?.id) {
    throw new ApiError("Unauthorized", 401);
  }
  return {
    id: session.user.id,
    role: (session.user as { role?: string }).role ?? "USER",
    email: session.user.email ?? "",
  };
}

/** Parse + validate a JSON body against a Zod schema. */
export async function parseBody<T>(req: Request, schema: ZodSchema<T>): Promise<T> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new ApiError("Invalid JSON body", 400);
  }
  try {
    return schema.parse(json);
  } catch (err) {
    if (err instanceof ZodError) {
      throw new ApiError(err.issues[0]?.message ?? "Validation failed", 422);
    }
    throw err;
  }
}

export function enforceRateLimit(req: Request, scope: string, limit = 20, windowMs = 60_000) {
  const result = rateLimit(clientKey(req, scope), limit, windowMs);
  if (!result.success) {
    throw new ApiError("Too many requests. Please slow down.", 429);
  }
}

/** Wrap a handler with centralized error handling. */
export function handler(
  fn: (req: Request, ctx: { params: Promise<Record<string, string>> }) => Promise<Response>,
) {
  return async (req: Request, ctx: { params: Promise<Record<string, string>> }) => {
    try {
      return await fn(req, ctx);
    } catch (err) {
      if (err instanceof ApiError) {
        return fail(err.message, err.status);
      }
      console.error("[API ERROR]", err);
      return fail("Internal server error", 500);
    }
  };
}
