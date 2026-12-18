import type { Mode } from "./reference";

export type Category = {
  key: string;
  path: string;
  title: string;
  navLabel: string;
  summary: string;
  intro: string;
  match: { curricula?: string[]; classes?: string[]; mode?: Mode };
  subjects: string[];
  audience: string[];
  tips: string[];
  faqs: { q: string; a: string }[];
};

export const categories: Category[] = [
  {
    key: "online", path: "/online-tutors", title: "Online Tutors", navLabel: "Online tutors",
    summary: "Live one-to-one lessons from home, for any class or curriculum.",
    intro: "Learn live over video from your own home. Online tuition suits families who want more choice of tutors, flexible timings, or lessons that don’t depend on traffic across Lahore.",
    match: { mode: "online" },
    subjects: ["mathematics", "physics", "chemistry", "biology", "english", "computer-science", "accounting", "economics"],
    audience: ["Students whose preferred subject specialist lives far away", "Families who want evening or weekend timings", "O Level, A Level and IGCSE students who need a specialist for one or two subjects"],
    tips: ["A stable internet connection and a quiet corner at home", "A laptop, tablet or phone with camera and microphone", "A notebook or a writing tablet so the tutor can see written working"],
    faqs: [{ q: "Is online tuition as effective as home tuition?", a: "It depends on the child. Many students do well online, especially older students. Younger children often benefit from a tutor in the room. You can choose either when you request a tutor." }],
  },
  {
    key: "o-level", path: "/o-level-tutors", title: "O Level Tutors in Lahore", navLabel: "O Level tutors",
    summary: "Subject specialists for O Level, from Mathematics to Pakistan Studies.",
    intro: "O Level subjects are marked against an exam board’s syllabus, not your child’s school notes. Look for tutors who teach to the board’s syllabus and past-paper style, and who can work alongside your child’s school.",
    match: { curricula: ["o-level"] },
    subjects: ["mathematics", "additional-mathematics", "physics", "chemistry", "biology", "english", "urdu", "islamiat", "pakistan-studies", "computer-science", "accounting", "business-studies", "economics", "sociology"],
    audience: ["Students in O Level programmes at schools such as LGS, Beaconhouse and others", "Private candidates preparing for O Level exams", "Students who need extra help in one or two subjects"],
    tips: ["Tell us the exam board and syllabus code from your child’s school", "Ask the tutor how they use past papers and examiner reports", "Plan lessons around your child’s official exam session"],
    faqs: [{ q: "Which O Level boards do tutors cover?", a: "Tutors list the boards they teach on their profile. Mention the board when you search so we can match you correctly." }],
  },
  {
    key: "a-level", path: "/a-level-tutors", title: "A Level Tutors in Lahore", navLabel: "A Level tutors",
    summary: "AS and A2 specialists for sciences, mathematics, business and more.",
    intro: "A Level demands depth in fewer subjects. Good A Level tutors know the syllabus closely, can explain difficult topics from first principles and help students manage both AS and A2 content.",
    match: { curricula: ["a-level"] },
    subjects: ["mathematics", "further-mathematics", "physics", "chemistry", "biology", "computer-science", "accounting", "business-studies", "economics", "psychology", "sociology", "english"],
    audience: ["AS and A2 students", "Students retaking units or whole subjects", "Students aiming for university admissions that depend on A Level grades"],
    tips: ["Share your child’s target grades so the tutor can plan around them", "Ask whether the tutor has taught the same paper combination", "Book lessons around practical and exam timetables"],
    faqs: [{ q: "Can I find a tutor for just one A Level subject?", a: "Yes. Most families request one subject at a time, and you can request more later." }],
  },
  {
    key: "igcse", path: "/igcse-tutors", title: "IGCSE Tutors in Lahore", navLabel: "IGCSE tutors",
    summary: "Tutors for Cambridge IGCSE and other international GCSE syllabuses.",
    intro: "IGCSE syllabuses differ between exam boards, so the right tutor is one who has taught your child’s specific board and subject code. Tell us the board when you search.",
    match: { curricula: ["igcse"] },
    subjects: ["mathematics", "additional-mathematics", "physics", "chemistry", "biology", "general-science", "english", "computer-science", "business-studies", "accounting", "economics", "urdu"],
    audience: ["IGCSE students in international and private schools in Lahore", "Students moving from another curriculum into IGCSE", "Students who want help with coursework-style or practical components"],
    tips: ["Note your exam board and subject code", "Ask which past-paper years the tutor works from", "Agree how often progress will be shared with you"],
    faqs: [{ q: "What is the difference between IGCSE and O Level?", a: "They are separate qualifications with different syllabuses and papers. A tutor experienced in one is not automatically the right fit for the other, so check the profile." }],
  },
  {
    key: "matric", path: "/matric-punjab-board-tutors", title: "Matric and Punjab Board Tutors", navLabel: "Matric and Punjab Board",
    summary: "Class 9 and 10 tutors for Punjab Board, Federal Board and other boards.",
    intro: "Matric (Classes 9 and 10) is a first major board exam. We list tutors for the Punjab Board, Federal Board and other boards, so your child learns the syllabus that will actually be examined.",
    match: { classes: ["class-9", "class-10"] },
    subjects: ["mathematics", "physics", "chemistry", "biology", "computer-science", "english", "urdu", "islamiat", "pakistan-studies", "general-science"],
    audience: ["Class 9 and 10 students preparing for annual board exams", "Students who need help with Science or Mathematics", "Families who want steady weekly support through the year"],
    tips: ["Tell us the board: Punjab, Federal or another board", "Ask your tutor to follow the current textbook for your board", "Share the school’s test schedule so lessons match it"],
    faqs: [{ q: "Do tutors teach both Punjab Board and Federal Board?", a: "Some do and some specialise. Each profile lists the boards the tutor teaches, and you can filter by board." }],
  },
  {
    key: "intermediate", path: "/intermediate-tutors", title: "Intermediate Tutors in Lahore", navLabel: "Intermediate tutors",
    summary: "FSc, FA, ICS and I.Com support for Classes 11 and 12.",
    intro: "Intermediate (Classes 11 and 12) sets up college and university choices. Whether your child is in FSc Pre-Medical, Pre-Engineering, ICS, I.Com or FA, we help you find a tutor who knows the subject and the board.",
    match: { classes: ["class-11", "class-12"] },
    subjects: ["physics", "chemistry", "biology", "mathematics", "computer-science", "statistics", "english", "urdu", "islamiat", "pakistan-studies", "accounting", "economics", "business-studies"],
    audience: ["First-year and second-year Intermediate students", "Students preparing for entry tests alongside Intermediate", "Students who need extra help with Physics, Chemistry or Mathematics"],
    tips: ["Tell us your group: Pre-Medical, Pre-Engineering, ICS, I.Com or Arts", "Ask about the tutor’s experience with your board’s papers", "Agree a lesson plan that leaves time for entry-test preparation if needed"],
    faqs: [{ q: "Can a tutor help with entry-test preparation?", a: "Some tutors do. Mention it in your request so we can look for the right match." }],
  },
];

export const getCategory = (key: string) => {
  const c = categories.find((x) => x.key === key);
  if (!c) throw new Error(`Unknown category: ${key}`);
  return c;
};
