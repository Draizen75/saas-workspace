import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(
    message: string,
    statusCode: number,
    code: string,
    details?: unknown
  ) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export class ValidationError extends AppError {
  constructor(message = "Invalid request input", details?: unknown) {
    super(message, 400, "VALIDATION_ERROR", details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Authentication required") {
    super(message, 401, "UNAUTHORIZED");
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "You do not have permission to perform this action") {
    super(message, 403, "FORBIDDEN");
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found") {
    super(message, 404, "NOT_FOUND");
  }
}

export class ConflictError extends AppError {
  constructor(message = "Resource already exists") {
    super(message, 409, "CONFLICT");
  }
}

export class TooManyRequestsError extends AppError {
  constructor(message = "Too many requests. Please try again later.") {
    super(message, 429, "RATE_LIMITED");
  }
}

/**
 * Detects missing table/column PostgREST & PostgreSQL error codes so optional
 * forward-fix migrations can degrade gracefully when not yet applied.
 */
export function isMissingSchemaError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = "code" in error ? String(error.code) : "";
  return (
    code === "42P01" ||
    code === "42703" ||
    code === "PGRST204" ||
    code === "PGRST205"
  );
}

/**
 * Converts known application, validation, or PostgreSQL errors into safe
 * JSON HTTP responses without leaking internal database details.
 */
export function handleApiError(error: unknown): NextResponse {
  // Let Next.js internal prerender signals (e.g. from `await connection()`)
  // propagate so dynamic Route Handlers are not logged as 500s during build.
  if (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    (error as { digest?: unknown }).digest === "HANGING_PROMISE_REJECTION"
  ) {
    throw error;
  }

  if (error instanceof AppError) {
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details !== undefined ? { details: error.details } : {}),
        },
      },
      { status: error.statusCode }
    );
  }

  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Validation failed",
          details: error.flatten().fieldErrors,
        },
      },
      { status: 400 }
    );
  }

  // Handle common PostgREST / PostgreSQL error codes safely
  if (typeof error === "object" && error !== null && "code" in error) {
    const pgCode = String((error as { code: unknown }).code);
    if (pgCode === "23505") {
      return NextResponse.json(
        {
          error: {
            code: "CONFLICT",
            message: "A record with this identifier already exists",
          },
        },
        { status: 409 }
      );
    }
    if (
      pgCode === "23503" ||
      pgCode === "22P02" ||
      pgCode === "23514" ||
      pgCode === "22023"
    ) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Invalid reference or input constraint violation",
          },
        },
        { status: 400 }
      );
    }
    if (pgCode === "42501") {
      return NextResponse.json(
        {
          error: {
            code: "FORBIDDEN",
            message: "You do not have permission to perform this action",
          },
        },
        { status: 403 }
      );
    }
    if (pgCode === "P0002") {
      const msg =
        "message" in error && typeof error.message === "string" && error.message
          ? error.message
          : "Requested resource was not found";
      return NextResponse.json(
        {
          error: {
            code: "NOT_FOUND",
            message: msg,
          },
        },
        { status: 404 }
      );
    }
  }

  console.error("Unhandled API error:", error);

  return NextResponse.json(
    {
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "An unexpected error occurred",
      },
    },
    { status: 500 }
  );
}
