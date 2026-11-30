type AnyObject = Record<string, any>;

const objectOf = (input: unknown): AnyObject =>
  input && typeof input === "object" && !Array.isArray(input)
    ? (input as AnyObject)
    : {};

const stringOf = (input: unknown): string =>
  typeof input === "string" ? input : input == null ? "" : String(input);

export function adaptUniversityDetail<T extends object>(raw: T) {
  const input = raw as AnyObject;
  const content = objectOf(input.content);
  const storedCourseSection = objectOf(content.courses);
  const receivedCourseSection = objectOf(input.courses);
  const courses = Array.isArray(input.courses)
    ? input.courses
    : Array.isArray(receivedCourseSection.famous_courses)
      ? receivedCourseSection.famous_courses
      : [];
  const rawPlacements = {
    ...objectOf(content.placements),
    ...objectOf(input.placements),
  };
  const recruiters = Array.isArray(rawPlacements.top_recruiters_imgs)
    ? rawPlacements.top_recruiters_imgs
        .map((item: unknown) => {
          const entry =
            typeof item === "string" ? { url: item } : objectOf(item);
          return {
            url: stringOf(entry.url),
            alternativeText: stringOf(entry.alternativeText ?? entry.altText),
            name: stringOf(entry.name),
          };
        })
        .filter((item: { url: string }) => item.url)
    : [];

  const gallerys = Array.isArray(input.gallerys)
    ? input.gallerys
    : Array.isArray(input.gallery)
      ? input.gallery.map((item: any) => ({
          id: item.mediaId || item.media?.id || item.id,
          url: item.url || item.media?.url,
          alternativeText: item.altText || "",
          name: item.media?.name || item.url || "",
        }))
      : [];

  return {
    ...content,
    ...input,
    country:
      typeof input.country === "string"
        ? input.country
        : stringOf(objectOf(input.country).name),
    courses: {
      ...storedCourseSection,
      ...receivedCourseSection,
      description: stringOf(
        receivedCourseSection.description ?? storedCourseSection.description,
      ),
      famous_courses: courses
        .filter(
          (course: any) => !course.status || course.status === "PUBLISHED",
        )
        .map((course: any) => ({
          id: course.id,
          name: stringOf(course.name),
          annual_fee: stringOf(course.annual_fee ?? course.annualFee),
          duration: stringOf(course.duration),
        })),
    },
    placements: { ...rawPlacements, top_recruiters_imgs: recruiters },
    gallerys,
  } as unknown as T & {
    country: string;
    courses: {
      description: string;
      famous_courses: {
        id?: string;
        name: string;
        annual_fee: string;
        duration: string;
      }[];
    };
    gallerys: typeof gallerys;
  };
}
