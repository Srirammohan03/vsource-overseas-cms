import { Prisma, PublishStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const assetSchema = z
  .object({
    id: z.string().optional(),
    url: z.string().min(1),
    altText: z.string().optional(),
    alternativeText: z.string().optional(),
    name: z.string().optional(),
  })
  .passthrough();

const courseSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "Each course requires a name."),
  annualFee: z.string().default(""),
  duration: z.string().default(""),
});

export const universityEditorSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "University name is required."),
  country: z.string().trim().min(1, "Please select a country."),
  campus: z.string().default(""),
  website: z.string().default(""),
  slug: z
    .string()
    .trim()
    .min(1)
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Use lowercase letters, numbers and hyphens for the slug.",
    ),
  status: z.enum(["DRAFT", "PUBLISHED"]).default("DRAFT"),
  logo: assetSchema.nullable().optional(),
  banner: assetSchema.nullable().optional(),
  content: z.record(z.string(), z.unknown()),
  courses: z.array(courseSchema).optional(),
  gallery: z.array(assetSchema).optional(),
});

export type UniversityEditorPayload = z.infer<typeof universityEditorSchema>;
type DbTransaction = Prisma.TransactionClient;
type Asset = z.infer<typeof assetSchema>;

export class UniversityEditorError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
    this.name = "UniversityEditorError";
  }
}

const obj = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const jsonObject = (value: Record<string, unknown>): Prisma.InputJsonValue =>
  JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;

async function resolveImages(
  tx: DbTransaction,
  images: Asset[],
  fieldName: string,
) {
  if (!images.length) return [];
  const ids = images
    .map((image) => image.id)
    .filter((id): id is string => Boolean(id));
  const urls = images.map((image) => image.url);
  const found = await tx.media.findMany({
    where: {
      mimeType: { startsWith: "image/" },
      OR: [{ id: { in: ids } }, { url: { in: urls } }],
    },
    select: { id: true, url: true, name: true, mimeType: true, altText: true },
  });
  const normalized = images.map((image) => {
    const record =
      found.find((match) => match.id === image.id && match.url === image.url) ||
      found.find((match) => match.url === image.url) ||
      found.find((match) => match.id === image.id);
    if (!record)
      throw new UniversityEditorError(
        `A selected ${fieldName} image is no longer in the media library.`,
      );
    return {
      id: record.id,
      url: record.url,
      name: record.name,
      mimeType: record.mimeType,
      alternativeText:
        image.altText ?? image.alternativeText ?? record.altText ?? "",
    };
  });
  if (new Set(normalized.map((image) => image.id)).size !== normalized.length) {
    throw new UniversityEditorError(
      `The same image was selected more than once for ${fieldName}.`,
    );
  }
  return normalized;
}

async function normalizeMediaContent(
  tx: DbTransaction,
  data: UniversityEditorPayload,
) {
  const content = JSON.parse(JSON.stringify(data.content)) as Record<
    string,
    unknown
  >;
  const placements = obj(content.placements);
  const existingRecruiters = placements.top_recruiters_imgs;
  if (Array.isArray(existingRecruiters)) {
    const assets: Asset[] = existingRecruiters
      .map((entry) => {
        if (typeof entry === "string") return { url: entry };
        const record = obj(entry);
        return {
          id: typeof record.id === "string" ? record.id : undefined,
          url: typeof record.url === "string" ? record.url : "",
          altText:
            typeof record.altText === "string" ? record.altText : undefined,
          alternativeText:
            typeof record.alternativeText === "string"
              ? record.alternativeText
              : undefined,
          name: typeof record.name === "string" ? record.name : undefined,
        };
      })
      .filter((asset) => asset.url);
    const resolved = await resolveImages(tx, assets, "recruiter logos");
    content.placements = {
      ...placements,
      top_recruiters_imgs: resolved.map((image) => ({
        id: image.id,
        url: image.url,
        name: image.name,
        alternativeText: image.alternativeText,
      })),
    };
  }
  return jsonObject(content);
}

async function normalizeSingleImage(
  tx: DbTransaction,
  image: Asset | null | undefined,
  label: string,
) {
  if (!image) return Prisma.DbNull;
  const resolved = await resolveImages(tx, [image], label);
  return {
    url: resolved[0].url,
    alternativeText: resolved[0].alternativeText,
  } as Prisma.InputJsonObject;
}

async function syncGallery(
  tx: DbTransaction,
  universityId: string,
  selected: Asset[],
) {
  const images = await resolveImages(tx, selected, "campus gallery");
  await tx.universityGallery.deleteMany({ where: { universityId } });
  if (images.length) {
    await tx.universityGallery.createMany({
      data: images.map((image, order) => ({
        universityId,
        mediaId: image.id,
        url: image.url,
        altText: image.alternativeText,
        order,
      })),
    });
  }
}

async function syncCourses(
  tx: DbTransaction,
  universityId: string,
  selected: NonNullable<UniversityEditorPayload["courses"]>,
  status: PublishStatus,
) {
  const existing = await tx.universityCourse.findMany({
    where: { universityId },
    select: { id: true },
  });
  const ownedIds = new Set(existing.map((item) => item.id));
  const incomingIds = selected
    .map((item) => item.id)
    .filter((id): id is string => Boolean(id));
  if (new Set(incomingIds).size !== incomingIds.length) {
    throw new UniversityEditorError("A course appears more than once.");
  }
  if (incomingIds.some((id) => !ownedIds.has(id))) {
    throw new UniversityEditorError(
      "A course does not belong to this university.",
    );
  }
  await tx.universityCourse.deleteMany({
    where: { universityId, id: { notIn: incomingIds } },
  });
  for (const [order, course] of selected.entries()) {
    if (course.id) {
      await tx.universityCourse.update({
        where: { id: course.id },
        data: {
          name: course.name,
          annualFee: course.annualFee,
          duration: course.duration,
          status,
          order,
        },
      });
    } else {
      await tx.universityCourse.create({
        data: {
          universityId,
          name: course.name,
          annualFee: course.annualFee,
          duration: course.duration,
          status,
          order,
        },
      });
    }
  }
}

const universityInclude = {
  country: true,
  courses: { orderBy: { order: "asc" as const } },
  gallery: { orderBy: { order: "asc" as const }, include: { media: true } },
} as const;

export async function getUniversityEditorRecord(id: string) {
  return prisma.university.findUnique({
    where: { id },
    include: universityInclude,
  });
}

export async function saveUniversityEditorRecord(
  raw: unknown,
  existingId?: string,
) {
  const data = universityEditorSchema.parse(raw);
  if (data.id && existingId && data.id !== existingId) {
    throw new UniversityEditorError("University ID does not match the URL.");
  }
  if (!existingId && data.id) {
    throw new UniversityEditorError(
      "Use the update URL when editing an existing university.",
    );
  }
  return prisma.$transaction(
    async (tx) => {
      const country = await tx.country.findFirst({
        where: { OR: [{ name: data.country }, { code: data.country }] },
        select: { id: true },
      });
      if (!country)
        throw new UniversityEditorError("Selected country was not found.");

      if (existingId) {
        const previous = await tx.university.findUnique({
          where: { id: existingId },
          select: { id: true },
        });
        if (!previous)
          throw new UniversityEditorError("University not found.", 404);
      }

      const content = await normalizeMediaContent(tx, data);
      const logo = await normalizeSingleImage(tx, data.logo, "university logo");
      const banner = await normalizeSingleImage(
        tx,
        data.banner,
        "university banner",
      );
      const recordData = {
        name: data.name,
        countryId: country.id,
        campus: data.campus,
        website: data.website,
        slug: data.slug,
        status: data.status,
        content,
        logo,
        banner,
      };

      const university = existingId
        ? await tx.university.update({
            where: { id: existingId },
            data: recordData,
          })
        : await tx.university.create({ data: recordData });

      if (data.courses !== undefined)
        await syncCourses(tx, university.id, data.courses, data.status);
      if (data.gallery !== undefined)
        await syncGallery(tx, university.id, data.gallery);

      return tx.university.findUniqueOrThrow({
        where: { id: university.id },
        include: universityInclude,
      });
    },
    { maxWait: 10000, timeout: 30000 },
  );
}
