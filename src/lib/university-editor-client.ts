// import {
//   universityFromRecord,
//   type UniversityForm,
// } from "../components/UniversityEditor";

import {
  UniversityForm,
  universityFromRecord,
} from "@/features/cms/components/UniversityEditor";

const requirementItems = (value: unknown) => {
  if (typeof value === "string") {
    return value
      .split(/\r?\n/)
      .map((line) => ({ requirement_item: line }))
      .filter((entry) => entry.requirement_item.trim());
  }
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => {
      if (typeof entry === "string") return { requirement_item: entry };
      if (entry && typeof entry === "object") {
        const row = entry as Record<string, unknown>;
        return { ...row, requirement_item: String(row.requirement_item ?? "") };
      }
      return { requirement_item: "" };
    })
    .filter((entry) => entry.requirement_item.trim());
};

const contentForSave = (value: UniversityForm) => {
  const content = { ...value.content } as Record<string, any>;
  const admissions =
    content.admissions &&
    typeof content.admissions === "object" &&
    !Array.isArray(content.admissions)
      ? content.admissions
      : {};
  if (Array.isArray(admissions.admissions_req)) {
    content.admissions = {
      ...admissions,
      admissions_req: admissions.admissions_req.map((group: any) => ({
        ...group,
        title: String(group?.title ?? ""),
        requirement_items: requirementItems(group?.requirement_items),
      })),
    };
  }
  return content;
};

export function universityEditorPayload(value: UniversityForm) {
  const payload: Record<string, unknown> = {
    id: value.id || undefined,
    name: value.name,
    country: value.country,
    campus: value.campus,
    website: value.website,
    slug: value.slug,
    status: value.status,
    logo: value.logo,
    banner: value.banner,
    content: contentForSave(value),
  };
  if (value.coursesLoaded !== false) {
    payload.courses = (value.courses || []).map((row) => ({
      ...(row.id ? { id: row.id } : {}),
      name: row.name,
      annualFee: row.annualFee,
      duration: row.duration,
    }));
  }
  if (value.galleryLoaded !== false) {
    payload.gallery = value.gallery.map((image) => ({
      id: image.id,
      url: image.url,
      altText: image.altText || "",
    }));
  }
  return payload;
}

async function jsonResponse(response: Response) {
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const fieldErrors = result.details?.fieldErrors as
      | Record<string, string[]>
      | undefined;
    const issue =
      fieldErrors &&
      Object.entries(fieldErrors).flatMap(([key, messages]) =>
        messages.map((message) => `${key}: ${message}`),
      )[0];
    throw new Error(
      issue ||
        result.error ||
        `University request failed (${response.status}).`,
    );
  }
  return result;
}

export async function loadUniversityForEditor(
  id: string,
): Promise<UniversityForm> {
  const response = await fetch(
    `/api/admin/universities/${encodeURIComponent(id)}/editor`,
    {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
    },
  );
  const record = await jsonResponse(response);
  return universityFromRecord(record);
}

export async function saveUniversityForm(
  value: UniversityForm,
): Promise<UniversityForm> {
  const id = value.id.trim();
  const url = id
    ? `/api/admin/universities/${encodeURIComponent(id)}/editor`
    : "/api/admin/universities/editor";
  const response = await fetch(url, {
    method: id ? "PUT" : "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(universityEditorPayload(value)),
  });
  const record = await jsonResponse(response);
  return universityFromRecord(record);
}
