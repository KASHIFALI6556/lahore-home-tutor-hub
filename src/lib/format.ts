export function formatClasses(ids: string[]): string {
  const nums = ids
    .filter((i) => /^class-\d+$/.test(i))
    .map((i) => Number(i.slice(6)))
    .sort((a, b) => a - b);
  const parts: string[] = [];
  for (let i = 0; i < nums.length; ) {
    let j = i;
    while (j + 1 < nums.length && nums[j + 1] === nums[j] + 1) j++;
    parts.push(i === j ? `Class ${nums[i]}` : `Classes ${nums[i]}–${nums[j]}`);
    i = j + 1;
  }
  if (ids.includes("o-level")) parts.push("O Level");
  if (ids.includes("a-level")) parts.push("A Level");
  return parts.join(", ");
}

export const formatPKR = (n: number) => `PKR ${Math.round(n).toLocaleString("en-US")}`;

/** e.g. "5 Nov 2026". Returns "" for a missing date. */
export const formatDate = (iso: string | null | undefined): string =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
