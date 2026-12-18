export type Option = { id: string; label: string };
export type Mode = "home" | "online";

export const classOptions: Option[] = [
  ...Array.from({ length: 12 }, (_, i) => ({ id: `class-${i + 1}`, label: `Class ${i + 1}` })),
  { id: "o-level", label: "O Level" },
  { id: "a-level", label: "A Level (AS / A2)" },
];

export const curriculumOptions: Option[] = [
  { id: "punjab-board", label: "Punjab Board (BISE)" },
  { id: "federal-board", label: "Federal Board (FBISE)" },
  { id: "aku-eb", label: "Aga Khan University Examination Board" },
  { id: "o-level", label: "O Level" },
  { id: "a-level", label: "A Level" },
  { id: "igcse", label: "IGCSE" },
  { id: "school", label: "Private school syllabus" },
];

export const subjectOptions: Option[] = [
  "Mathematics", "Additional Mathematics", "Further Mathematics", "Statistics",
  "Physics", "Chemistry", "Biology", "General Science", "Computer Science",
  "English", "Urdu", "Islamiat", "Pakistan Studies", "Social Studies",
  "Accounting", "Business Studies", "Economics", "Sociology", "Psychology",
].map((label) => ({ id: label.toLowerCase().replace(/\s+/g, "-"), label }));

export const areaOptions: Option[] = [
  "Allama Iqbal Town", "Askari", "Bahria Town", "Cantt", "DHA", "EME Society",
  "Faisal Town", "Garden Town", "Gulberg", "Iqbal Town", "Johar Town",
  "Model Town", "Raiwind Road", "Samanabad", "Shadman", "Township",
  "Valencia Town", "Wapda Town",
].map((label) => ({ id: label.toLowerCase().replace(/\s+/g, "-"), label }));

export const modeOptions: Option[] = [
  { id: "home", label: "Home tuition" },
  { id: "online", label: "Online" },
];

export const labelOf = (options: Option[], id: string) =>
  options.find((o) => o.id === id)?.label ?? id;

/** Returns the id only if it is a known option; stops bad URL values leaking into the UI. */
export const pick = (options: Option[], value: string | string[] | undefined) => {
  const v = Array.isArray(value) ? value[0] : value;
  return v && options.some((o) => o.id === v) ? v : "";
};
