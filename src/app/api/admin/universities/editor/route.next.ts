// src\app\api\admin\universities\editor\route.ts
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { requireApiRole } from "@/lib/permissions";
import {
  saveUniversityEditorRecord,
  UniversityEditorError,
} from "@/lib/university-admin-editor";

export async function POST(request: Request) {
  const access = await requireApiRole("EDITOR");
  if (access.response) return access.response;
  try {
    const result = await saveUniversityEditorRecord(await request.json());
    return NextResponse.json(result, { status: 201 });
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
    console.error("University creation failed", error);
    return NextResponse.json(
      { error: "Unable to save university." },
      { status: 500 },
    );
  }
}
