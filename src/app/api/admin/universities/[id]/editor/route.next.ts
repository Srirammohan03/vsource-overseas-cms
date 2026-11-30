// src\app\api\admin\universities\[id]\editor\route.ts
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { requireApiRole } from "@/lib/permissions";
import {
  getUniversityEditorRecord,
  saveUniversityEditorRecord,
  UniversityEditorError,
} from "@/lib/university-admin-editor";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  const access = await requireApiRole("EDITOR");
  if (access.response) return access.response;
  const { id } = await context.params;
  const record = await getUniversityEditorRecord(id);
  return record
    ? NextResponse.json(record)
    : NextResponse.json({ error: "University not found." }, { status: 404 });
}

export async function PUT(request: Request, context: Context) {
  const access = await requireApiRole("EDITOR");
  if (access.response) return access.response;
  try {
    const { id } = await context.params;
    const result = await saveUniversityEditorRecord(await request.json(), id);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          error: "Please correct the university form.",
          details: error.flatten(),
        },
        { status: 400 },
      );
    }
    if (error instanceof UniversityEditorError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "That university slug is already in use." },
        { status: 409 },
      );
    }
    console.error("University update failed", error);
    return NextResponse.json(
      { error: "Unable to update university." },
      { status: 500 },
    );
  }
}
