"use client";

import { ContentRecord, MediaAsset } from "../types";
import { MediaPicker, RichTextEditor, SelectField, TextField } from "./Fields";
import { Repeater } from "./Repeater";

type JsonObject = Record<string, any>;

type Requirement = { requirement_item: string; [key: string]: unknown };
type RequirementGroup = {
  title: string;
  requirement_items: Requirement[];
  [key: string]: unknown;
};

export type UniversityCourseForm = {
  id?: string;
  name: string;
  annualFee: string;
  duration: string;
};

export type UniversityForm = {
  id: string;
  name: string;
  country: string;
  campus: string;
  website: string;
  slug: string;
  status: "DRAFT" | "PUBLISHED";
  logo: JsonObject | null;
  banner: JsonObject | null;
  content: ContentRecord;
  gallery: MediaAsset[];
  courses?: UniversityCourseForm[];
  coursesLoaded?: boolean;
  galleryLoaded?: boolean;
};

const objectOf = (value: unknown): JsonObject =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonObject)
    : {};

const stringOf = (value: unknown): string => {
  if (typeof value === "string") return value;
  if (value === null || value === undefined) return "";
  if (typeof value === "number" || typeof value === "boolean")
    return String(value);
  return JSON.stringify(value, null, 2);
};

const rowsOf = (value: unknown): JsonObject[] =>
  Array.isArray(value) ? value.map(objectOf) : [];

const editableRowsOf = (value: unknown, fields: string[]): JsonObject[] =>
  rowsOf(value).map((row) => ({
    ...row,
    ...Object.fromEntries(fields.map((field) => [field, stringOf(row[field])])),
  }));

const requirementsOf = (value: unknown): Requirement[] => {
  if (typeof value === "string") {
    return value
      .split(/\r?\n/)
      .filter((item) => item.trim())
      .map((item) => ({ requirement_item: item }));
  }
  if (!Array.isArray(value)) return [];
  return value.map((item) =>
    typeof item === "string"
      ? { requirement_item: item }
      : {
          ...objectOf(item),
          requirement_item: stringOf(objectOf(item).requirement_item),
        },
  );
};

const groupsOf = (value: unknown): RequirementGroup[] =>
  rowsOf(value).map((item) => ({
    ...item,
    title: stringOf(item.title),
    requirement_items: requirementsOf(item.requirement_items),
  }));

const assetsOf = (value: unknown): MediaAsset[] => {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      const record = typeof item === "string" ? { url: item } : objectOf(item);
      const url = stringOf(record.url);
      if (!url) return null;
      return {
        id: stringOf(record.mediaId || record.media?.id || record.id || url),
        url,
        name: stringOf(record.name || record.media?.name || url),
        mimeType: stringOf(
          record.mimeType || record.media?.mimeType || "image/webp",
        ),
        altText: stringOf(record.altText || record.alternativeText || ""),
        thumbnailPath: record.thumbnailPath || record.media?.thumbnailPath,
      } as MediaAsset;
    })
    .filter((item): item is MediaAsset => Boolean(item));
};

const singleAssetOf = (value: unknown): MediaAsset[] => {
  const record = objectOf(value);
  return record.url ? assetsOf([record]) : [];
};

const fromMediaAsset = (asset?: MediaAsset): JsonObject | null =>
  asset
    ? { id: asset.id, url: asset.url, alternativeText: asset.altText || "" }
    : null;

export const blankUniversity = (): UniversityForm => ({
  id: "",
  name: "",
  country: "UK",
  campus: "",
  website: "",
  slug: "",
  status: "DRAFT",
  logo: null,
  banner: null,
  content: {
    overview: "",
    stats: {
      acceptanceRate: "",
      Total_International_Students: "",
      ratio: "",
      placement: "",
    },
    rankings: { description: "", items: [] },
    intakes: { description: "", famous_intakes: [] },
    courses: { description: "" },
    cost_of_study: { description: "", expenses_table: [] },
    scholarship: { description: "", scholarship_details: [] },
    admissions: { description: "", admissions_req: [] },
    placements: { description: "", jobs: [], top_recruiters_imgs: [] },
    faqs: { accordion: [] },
  },
  gallery: [],
  courses: [],
  coursesLoaded: true,
  galleryLoaded: true,
});

export function universityFromRecord(item: ContentRecord): UniversityForm {
  const blank = blankUniversity();
  const source = objectOf(item.content);
  const defaults = objectOf(blank.content);
  const merged: JsonObject = { ...defaults, ...source };
  for (const key of [
    "stats",
    "rankings",
    "intakes",
    "courses",
    "cost_of_study",
    "scholarship",
    "admissions",
    "placements",
    "faqs",
  ]) {
    merged[key] = { ...objectOf(defaults[key]), ...objectOf(source[key]) };
  }
  for (const [section, key] of [
    ["rankings", "items"],
    ["intakes", "famous_intakes"],
    ["cost_of_study", "expenses_table"],
    ["scholarship", "scholarship_details"],
    ["placements", "jobs"],
    ["faqs", "accordion"],
  ]) {
    merged[section][key] = rowsOf(merged[section][key]);
  }
  merged.admissions.admissions_req = groupsOf(merged.admissions.admissions_req);
  merged.placements.top_recruiters_imgs = assetsOf(
    merged.placements.top_recruiters_imgs,
  );

  const recordCourses = Array.isArray(item.courses) ? item.courses : [];
  const recordGallery = Array.isArray(item.gallery) ? item.gallery : [];

  return {
    ...blank,
    id: stringOf(item.id),
    name: stringOf(item.name),
    country: stringOf(objectOf(item.country).name || item.country || "UK"),
    campus: stringOf(item.campus),
    website: stringOf(item.website),
    slug: stringOf(item.slug),
    status: item.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
    logo: Object.keys(objectOf(item.logo)).length ? objectOf(item.logo) : null,
    banner: Object.keys(objectOf(item.banner)).length
      ? objectOf(item.banner)
      : null,
    content: merged,
    gallery: assetsOf(
      recordGallery.map((asset: unknown) => {
        const item = objectOf(asset);
        return {
          ...item,
          id: item.mediaId || item.media?.id || item.id,
          url: item.url || item.media?.url,
          name: item.media?.name || item.name,
          mimeType: item.media?.mimeType || item.mimeType,
          thumbnailPath: item.media?.thumbnailPath || item.thumbnailPath,
        };
      }),
    ),
    galleryLoaded: !item.id || Array.isArray(item.gallery),
    courses: recordCourses.map((course: unknown) => {
      const row = objectOf(course);
      return {
        id: stringOf(row.id) || undefined,
        name: stringOf(row.name),
        annualFee: stringOf(row.annualFee ?? row.annual_fee),
        duration: stringOf(row.duration),
      };
    }),
    coursesLoaded: !item.id || Array.isArray(item.courses),
  };
}

const fieldClass =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:ring-2 focus:ring-red-100";
const addClass =
  "inline-flex items-center justify-center rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-100";
const removeClass =
  "rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 transition hover:border-red-200 hover:text-red-600";
const paneClass =
  "min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 lg:p-6";
const richClass =
  "col-span-full min-w-0 w-full [&>*]:!w-full [&>*]:!max-w-none [&_textarea]:!w-full [&_textarea]:!max-w-none [&_textarea]:!min-h-[240px] [&_textarea]:resize-y [&_textarea]:leading-relaxed [&_[contenteditable=true]]:!w-full [&_[contenteditable=true]]:!min-h-[240px] [&_[contenteditable=true]]:break-words";

export default function UniversityEditor({
  value,
  onChange,
}: {
  value: UniversityForm;
  onChange: (next: UniversityForm) => void;
}) {
  const content = objectOf(value.content);
  const section = (key: string) => objectOf(content[key]);
  const set = <K extends keyof UniversityForm>(
    key: K,
    next: UniversityForm[K],
  ) => onChange({ ...value, [key]: next });
  const patchContent = (key: string, next: unknown) =>
    set("content", { ...content, [key]: next } as ContentRecord);
  const patchSection = (key: string, patch: JsonObject) =>
    patchContent(key, { ...section(key), ...patch });
  const description = (key: string) => stringOf(section(key).description);
  const updateDescription = (key: string, next: string) =>
    patchSection(key, { description: next });
  const updateRows = (sectionKey: string, field: string, rows: JsonObject[]) =>
    patchSection(sectionKey, { [field]: rows });
  const groups = groupsOf(section("admissions").admissions_req);
  const courses = value.courses || [];
  const updateCourses = (next: UniversityCourseForm[]) => set("courses", next);
  const updateGroup = (index: number, next: RequirementGroup) =>
    updateRows(
      "admissions",
      "admissions_req",
      groups.map((group, i) => (i === index ? next : group)),
    );

  return (
    <div className="grid w-full min-w-0 grid-cols-1 gap-6 lg:gap-8">
      <section className={`grid grid-cols-1 gap-5 md:grid-cols-2 ${paneClass}`}>
        <h3 className="text-lg font-bold text-slate-900 md:col-span-2">
          University details
        </h3>
        <TextField
          label="University name"
          required
          value={value.name}
          onChange={(v) => set("name", v)}
        />
        <SelectField
          label="Country"
          value={value.country}
          onChange={(v) => set("country", v)}
          options={["UK", "USA", "Canada", "Ireland", "France"].map(
            (country) => ({ value: country, label: country }),
          )}
        />
        <TextField
          label="Location / campus"
          value={value.campus}
          onChange={(v) => set("campus", v)}
        />
        <TextField
          label="URL slug"
          required
          value={value.slug}
          onChange={(v) => set("slug", v)}
        />
        <TextField
          label="Official website"
          value={value.website}
          onChange={(v) => set("website", v)}
        />
        <SelectField
          label="Publication"
          value={value.status}
          onChange={(v) => set("status", v as UniversityForm["status"])}
          options={[
            { value: "DRAFT", label: "Draft" },
            { value: "PUBLISHED", label: "Published" },
          ]}
        />
        <div className="min-w-0">
          <MediaPicker
            label="University logo"
            folder="universities"
            value={singleAssetOf(value.logo)}
            onChange={(assets) => set("logo", fromMediaAsset(assets[0]))}
          />
        </div>
        <div className="min-w-0">
          <MediaPicker
            label="University banner"
            folder="banners"
            value={singleAssetOf(value.banner)}
            onChange={(assets) => set("banner", fromMediaAsset(assets[0]))}
          />
        </div>
      </section>

      <details open className={paneClass}>
        <summary className="cursor-pointer select-none text-lg font-bold tracking-tight text-slate-900 marker:text-red-600">
          Overview facts and rankings
        </summary>
        <div className="mt-6 grid min-w-0 grid-cols-1 gap-6 md:grid-cols-2">
          <div className={`${richClass} md:col-span-2`}>
            <RichTextEditor
              label="overview description"
              value={stringOf(content.overview)}
              onChange={(v) => patchContent("overview", v)}
            />
          </div>
          {[
            ["acceptanceRate", "Acceptance rate"],
            ["Total_International_Students", "International students"],
            ["ratio", "Student ratio"],
            ["placement", "Placement rate"],
          ].map(([key, label]) => (
            <TextField
              key={key}
              label={label}
              value={stringOf(section("stats")[key])}
              onChange={(next) => patchSection("stats", { [key]: next })}
            />
          ))}
          <div className="min-w-0 md:col-span-2">
            <div className={`${richClass} md:col-span-2`}>
              <RichTextEditor
                label="Ranking description"
                value={description("rankings")}
                onChange={(v) => updateDescription("rankings", v)}
              />
            </div>
            <Repeater
              label="Rankings"
              rows={editableRowsOf(section("rankings").items, [
                "title",
                "description",
              ])}
              fields={[
                { key: "title", label: "Ranking" },
                { key: "description", label: "Position / detail" },
              ]}
              createRow={() => ({ title: "", description: "" })}
              onChange={(rows) => updateRows("rankings", "items", rows)}
            />
          </div>
          <div className={`${richClass} md:col-span-2`}>
            <RichTextEditor
              label="Intakes description"
              value={description("intakes")}
              onChange={(v) => updateDescription("intakes", v)}
            />
          </div>
          <div className="min-w-0 md:col-span-2">
            <Repeater
              label="Intakes"
              rows={editableRowsOf(section("intakes").famous_intakes, [
                "title",
                "description",
              ])}
              fields={[
                { key: "title", label: "Intake" },
                { key: "description", label: "Description", kind: "multiline" },
              ]}
              createRow={() => ({ title: "", description: "" })}
              onChange={(rows) => updateRows("intakes", "famous_intakes", rows)}
            />
          </div>
        </div>
      </details>

      <details open className={paneClass}>
        <summary className="cursor-pointer select-none text-lg font-bold tracking-tight text-slate-900 marker:text-red-600">
          Top courses
        </summary>
        <div className="mt-6 grid min-w-0 grid-cols-1 gap-6">
          <div className={richClass}>
            <RichTextEditor
              label="Top Courses description"
              value={description("courses")}
              onChange={(v) => updateDescription("courses", v)}
            />
          </div>
          {value.coursesLoaded === false && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              The current university response did not include course records.
              Existing courses will be kept unchanged when you save. Load the
              full university detail response to edit existing courses here.
            </p>
          )}
          {courses.map((course, index) => (
            <div
              key={course.id || `new-course-${index}`}
              className="grid min-w-0 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 lg:grid-cols-3"
            >
              <div className="lg:col-span-3 flex items-center justify-between gap-3">
                <h4 className="text-sm font-bold text-slate-700">
                  Course {index + 1}
                </h4>
                <button
                  type="button"
                  className={removeClass}
                  onClick={() =>
                    updateCourses(courses.filter((_, i) => i !== index))
                  }
                >
                  Remove course
                </button>
              </div>
              <label className="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                Course name
                <input
                  className={fieldClass}
                  value={course.name}
                  onChange={(event) =>
                    updateCourses(
                      courses.map((row, i) =>
                        i === index
                          ? { ...row, name: event.target.value }
                          : row,
                      ),
                    )
                  }
                  placeholder="MBA Global Business"
                />
              </label>
              <label className="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                Annual fee
                <input
                  className={fieldClass}
                  value={course.annualFee}
                  onChange={(event) =>
                    updateCourses(
                      courses.map((row, i) =>
                        i === index
                          ? { ...row, annualFee: event.target.value }
                          : row,
                      ),
                    )
                  }
                  placeholder="£20,350.00"
                />
              </label>
              <label className="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
                Duration
                <input
                  className={fieldClass}
                  value={course.duration}
                  onChange={(event) =>
                    updateCourses(
                      courses.map((row, i) =>
                        i === index
                          ? { ...row, duration: event.target.value }
                          : row,
                      ),
                    )
                  }
                  placeholder="12 Months"
                />
              </label>
            </div>
          ))}
          <button
            type="button"
            disabled={value.coursesLoaded === false}
            className={`${addClass} disabled:cursor-not-allowed disabled:opacity-50`}
            onClick={() =>
              updateCourses([
                ...courses,
                { name: "", annualFee: "", duration: "" },
              ])
            }
          >
            + Add course
          </button>
        </div>
      </details>

      <details className={paneClass}>
        <summary className="cursor-pointer select-none text-lg font-bold tracking-tight text-slate-900 marker:text-red-600">
          Study costs
        </summary>
        <div className="mt-6 grid w-full min-w-0 grid-cols-1 gap-8">
          <div className={richClass}>
            <RichTextEditor
              label="Study costs introduction"
              value={description("cost_of_study")}
              onChange={(v) => updateDescription("cost_of_study", v)}
            />
          </div>
          <Repeater
            label="Annual expenses"
            rows={editableRowsOf(section("cost_of_study").expenses_table, [
              "types_of_expenses",
              "annual_expenses",
            ])}
            fields={[
              { key: "types_of_expenses", label: "Expense" },
              { key: "annual_expenses", label: "Annual amount" },
            ]}
            createRow={() => ({ types_of_expenses: "", annual_expenses: "" })}
            onChange={(rows) =>
              updateRows("cost_of_study", "expenses_table", rows)
            }
          />
        </div>
      </details>
      <details className={paneClass}>
        <summary className="cursor-pointer select-none text-lg font-bold tracking-tight text-slate-900 marker:text-red-600">
          Scholarships
        </summary>
        <div className="mt-6 grid w-full min-w-0 grid-cols-1 gap-8">
          <div className={richClass}>
            <RichTextEditor
              label="Scholarships introduction"
              value={description("scholarship")}
              onChange={(v) => updateDescription("scholarship", v)}
            />
          </div>
          <Repeater
            label="Scholarships"
            rows={editableRowsOf(section("scholarship").scholarship_details, [
              "title",
              "amount",
              "type",
              "level",
            ])}
            fields={[
              { key: "title", label: "Scholarship" },
              { key: "amount", label: "Amount" },
              { key: "type", label: "Type" },
              { key: "level", label: "Level" },
            ]}
            createRow={() => ({ title: "", amount: "", type: "", level: "" })}
            onChange={(rows) =>
              updateRows("scholarship", "scholarship_details", rows)
            }
          />
        </div>
      </details>
      <details className={paneClass}>
        <summary className="cursor-pointer select-none text-lg font-bold tracking-tight text-slate-900 marker:text-red-600">
          Admissions
        </summary>
        <div className="mt-6 grid w-full min-w-0 grid-cols-1 gap-8">
          <div className={richClass}>
            <RichTextEditor
              label="Admission information"
              value={description("admissions")}
              onChange={(v) => updateDescription("admissions", v)}
            />
          </div>
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h4 className="text-sm font-bold text-slate-900">
                Admission requirements
              </h4>
              <button
                type="button"
                className={addClass}
                onClick={() =>
                  updateRows("admissions", "admissions_req", [
                    ...groups,
                    {
                      title: "",
                      requirement_items: [{ requirement_item: "" }],
                    },
                  ])
                }
              >
                + Add requirement group
              </button>
            </div>
            {groups.map((group, groupIndex) => (
              <div
                key={groupIndex}
                className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
              >
                <div className="flex flex-wrap items-end gap-3">
                  <label className="grid min-w-0 flex-1 basis-48 gap-2 text-sm font-medium text-slate-700">
                    Requirement group
                    <input
                      className={fieldClass}
                      value={group.title}
                      onChange={(event) =>
                        updateGroup(groupIndex, {
                          ...group,
                          title: event.target.value,
                        })
                      }
                      placeholder="Academic Requirements"
                    />
                  </label>
                  <button
                    type="button"
                    className={removeClass}
                    onClick={() =>
                      updateRows(
                        "admissions",
                        "admissions_req",
                        groups.filter((_, i) => i !== groupIndex),
                      )
                    }
                  >
                    Remove group
                  </button>
                </div>
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-slate-700">
                    Requirements (one per line)
                  </label>
                  {group.requirement_items.map((item, itemIndex) => (
                    <div
                      key={itemIndex}
                      className="flex min-w-0 items-start gap-2"
                    >
                      <input
                        aria-label={`Requirement ${itemIndex + 1} of group ${groupIndex + 1}`}
                        className={fieldClass}
                        value={item.requirement_item}
                        onChange={(event) =>
                          updateGroup(groupIndex, {
                            ...group,
                            requirement_items: group.requirement_items.map(
                              (entry, i) =>
                                i === itemIndex
                                  ? {
                                      ...entry,
                                      requirement_item: event.target.value,
                                    }
                                  : entry,
                            ),
                          })
                        }
                        placeholder="Enter an admission requirement"
                      />
                      <button
                        type="button"
                        className={removeClass}
                        aria-label={`Remove requirement ${itemIndex + 1}`}
                        onClick={() =>
                          updateGroup(groupIndex, {
                            ...group,
                            requirement_items: group.requirement_items.filter(
                              (_, i) => i !== itemIndex,
                            ),
                          })
                        }
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    className={addClass}
                    onClick={() =>
                      updateGroup(groupIndex, {
                        ...group,
                        requirement_items: [
                          ...group.requirement_items,
                          { requirement_item: "" },
                        ],
                      })
                    }
                  >
                    + Add requirement
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </details>

      <details className={paneClass} open>
        <summary className="cursor-pointer select-none text-lg font-bold tracking-tight text-slate-900 marker:text-red-600">
          Placements and career opportunities
        </summary>

        <div className="mt-6 flex w-full min-w-0 flex-col gap-6 lg:gap-8">
          <section className="block w-full min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
            <div className="mb-5">
              <h4 className="text-base font-semibold text-slate-900">
                Placement details
              </h4>
              <p className="mt-1 text-sm leading-relaxed text-slate-500">
                Manage placement information, career support and employment
                opportunities for students.
              </p>
            </div>

            <div className="block w-full min-w-0 [&>*]:!w-full [&>*]:!max-w-none [&_textarea]:!w-full [&_textarea]:!min-h-[300px] [&_textarea]:resize-y [&_textarea]:!max-w-none [&_textarea]:leading-relaxed">
              <RichTextEditor
                label="Placements information"
                value={description("placements")}
                onChange={(v) => updateDescription("placements", v)}
              />
            </div>
          </section>

          <section className="block w-full min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
            <div className="mb-5">
              <h4 className="text-base font-semibold text-slate-900">
                Recruitment partners
              </h4>
              <p className="mt-1 text-sm leading-relaxed text-slate-500">
                Upload company logos and arrange them in the preferred display
                order.
              </p>
            </div>

            <div className="block w-full min-w-0 [&>*]:!w-full [&>*]:!max-w-none [&_img]:!object-contain">
              <MediaPicker
                label="Top recruiter / company logos"
                folder="universities"
                multiple
                value={assetsOf(section("placements").top_recruiters_imgs)}
                onChange={(assets) =>
                  patchSection("placements", {
                    top_recruiters_imgs: assets,
                  })
                }
              />
            </div>
          </section>

          <section className="block w-full min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
            <div className="mb-5">
              <h4 className="text-base font-semibold text-slate-900">
                Career and salary information
              </h4>
              <p className="mt-1 text-sm leading-relaxed text-slate-500">
                Add job profiles and their average annual salary.
              </p>
            </div>

            <div className="block w-full min-w-0 [&>*]:!w-full [&>*]:!max-w-none">
              <Repeater
                label="Job outcomes"
                rows={editableRowsOf(section("placements").jobs, [
                  "job_profiles",
                  "average_salary",
                ])}
                fields={[
                  {
                    key: "job_profiles",
                    label: "Job profile",
                  },
                  {
                    key: "average_salary",
                    label: "Average salary",
                  },
                ]}
                createRow={() => ({
                  job_profiles: "",
                  average_salary: "",
                })}
                onChange={(rows) => updateRows("placements", "jobs", rows)}
              />
            </div>
          </section>
        </div>
      </details>

      <details className={paneClass}>
        <summary className="cursor-pointer select-none text-lg font-bold tracking-tight text-slate-900 marker:text-red-600">
          Frequently asked questions
        </summary>

        <div className="mt-6 block w-full min-w-0">
          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
            <div className="mb-5">
              <h4 className="text-base font-semibold text-slate-900">
                Student questions and answers
              </h4>
              <p className="mt-1 text-sm leading-relaxed text-slate-500">
                Add helpful answers to commonly asked university questions.
              </p>
            </div>

            <div className="block w-full min-w-0 [&>*]:!w-full [&>*]:!max-w-none [&_textarea]:!min-h-[140px] [&_textarea]:resize-y">
              <Repeater
                label="Frequently asked questions"
                rows={editableRowsOf(section("faqs").accordion, [
                  "question",
                  "answer",
                ])}
                fields={[
                  {
                    key: "question",
                    label: "Question",
                  },
                  {
                    key: "answer",
                    label: "Answer",
                    kind: "multiline",
                  },
                ]}
                createRow={() => ({
                  question: "",
                  answer: "",
                })}
                onChange={(rows) => updateRows("faqs", "accordion", rows)}
              />
            </div>
          </section>
        </div>
      </details>

      <details className={paneClass}>
        <summary className="cursor-pointer select-none text-lg font-bold tracking-tight text-slate-900 marker:text-red-600">
          Campus gallery
        </summary>

        <div className="mt-6 block w-full min-w-0">
          <section className="w-full min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h4 className="text-base font-semibold text-slate-900">
                  University campus images
                </h4>

                <p className="mt-1 text-sm leading-relaxed text-slate-500">
                  Upload campus photographs, manage alternative text and arrange
                  the gallery display order.
                </p>
              </div>

              {value.galleryLoaded !== false && (
                <span className="w-fit shrink-0 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600">
                  {value.gallery.length} images
                </span>
              )}
            </div>

            {value.galleryLoaded === false ? (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-800">
                Gallery records were not included in the loaded university
                response. Existing gallery images will be preserved. Load the
                full university detail response to manage them.
              </p>
            ) : (
              <div className="block w-full min-w-0 [&>*]:!w-full [&>*]:!max-w-none">
                <MediaPicker
                  label="Campus images"
                  folder="universities"
                  multiple
                  value={value.gallery}
                  onChange={(assets) => set("gallery", assets)}
                />
              </div>
            )}
          </section>
        </div>
      </details>
    </div>
  );
}
