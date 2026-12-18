export type FirstMonthSplit = {
  monthlyFee: number;
  commission: number;
  teacherFirstMonth: number;
  teacherFromMonthTwo: number;
};

/** Placement commission: a percentage of the FIRST month's fee only. Rounded to the nearest rupee. */
export function calculateFirstMonth(monthlyFee: number, percent: number): FirstMonthSplit | null {
  if (!Number.isFinite(monthlyFee) || monthlyFee <= 0) return null;
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) return null;
  const commission = Math.round((monthlyFee * percent) / 100);
  return {
    monthlyFee,
    commission,
    teacherFirstMonth: monthlyFee - commission,
    teacherFromMonthTwo: monthlyFee,
  };
}
