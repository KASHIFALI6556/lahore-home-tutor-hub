export type Role = "parent" | "teacher" | "admin";
/** Roles a person may pick on the public registration form. Admin is never offered. */
export type SignupRole = "parent" | "teacher";

export type FormState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
  /** Echoed back so the form can keep what the person typed (never passwords). */
  values?: Record<string, string>;
};

export const initialFormState: FormState = { status: "idle" };

export const dashboardPathFor = (role: Role): string =>
  role === "admin" ? "/admin" : role === "teacher" ? "/dashboard/teacher" : "/dashboard/parent";
