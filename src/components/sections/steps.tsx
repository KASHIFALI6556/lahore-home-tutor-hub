export type Step = { title: string; text: string };

/** Numbered because these really are sequential steps. */
export function Steps({ steps }: { steps: Step[] }) {
  return (
    <ol className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
      {steps.map((s, i) => (
        <li key={s.title} className="relative rounded-2xl border border-line bg-white p-5 shadow-card">
          <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-full bg-ink font-serif font-semibold text-white">{i + 1}</span>
          <h3 className="mt-4 text-xl"><span className="sr-only">Step {i + 1}: </span>{s.title}</h3>
          <p className="mt-2 text-muted">{s.text}</p>
        </li>
      ))}
    </ol>
  );
}

export const parentSteps: Step[] = [
  { title: "Tell us what you need", text: "Choose the class, subject, curriculum, area and whether you want home or online lessons." },
  { title: "Review matching tutors", text: "We shortlist reviewed tutors who fit your request. You see their subjects, experience and general area." },
  { title: "Choose and agree the fee", text: "Pick the tutor you like and agree the monthly fee and lesson schedule with them." },
  { title: "Lessons begin", text: "Your tutor starts. If it isn’t working out, contact us and we’ll look at other options." },
];

export const tutorSteps: Step[] = [
  { title: "Register", text: "Create a teacher account and tell us the subjects, classes and curricula you teach." },
  { title: "Upload your documents", text: "Share your ID and qualification documents. They stay private and are used only for verification." },
  { title: "Get reviewed", text: "Our team checks your documents and profile. You’re notified whether you’re approved." },
  { title: "Start teaching", text: "Approved tutors appear as Verified and can apply to matching tuition requests." },
];
