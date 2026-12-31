export type Example = { title: string; prompt: string; mobile: boolean; tint: string; art: React.ReactNode };

const ink = "#2B1D12";

/** Starter ideas. Each picture is a rough sketch of the app the prompt produces. */
export const EXAMPLES: Example[] = [
  {
    title: "Habit tracker", mobile: true, tint: "#CFE8D5",
    prompt: "A habit tracker with daily check-ins, streaks and a stats screen",
    art: (
      <>
        <rect x="56" y="10" width="48" height="96" rx="10" fill="#fff" />
        {[0, 1, 2, 3].map((r) => [0, 1, 2].map((c) => (
          <circle key={`${r}${c}`} cx={68 + c * 12} cy={30 + r * 14} r="4.5" fill={r * 3 + c < 8 ? "#2F7D4F" : "#DDEBDF"} />
        )))}
        <rect x="64" y="86" width="32" height="8" rx="4" fill="#2F7D4F" />
      </>
    ),
  },
  {
    title: "Recipe site", mobile: false, tint: "#FFD9C7",
    prompt: "A recipe site with search, categories and a detail page for each recipe",
    art: (
      <>
        <rect x="22" y="16" width="116" height="90" rx="8" fill="#fff" />
        <circle cx="60" cy="58" r="24" fill="#FFE9DD" /><circle cx="60" cy="58" r="14" fill="#E4683A" />
        <rect x="94" y="40" width="34" height="6" rx="3" fill={ink} />
        {[54, 64, 74].map((y) => <rect key={y} x="94" y={y} width="28" height="4" rx="2" fill="#E7D8CB" />)}
      </>
    ),
  },
  {
    title: "Group chat", mobile: false, tint: "#CFE3F5",
    prompt: "A real-time chat app with rooms, usernames and an online list",
    art: (
      <>
        <rect x="24" y="22" width="70" height="24" rx="12" fill="#fff" />
        <rect x="58" y="52" width="78" height="24" rx="12" fill="#2F6CA3" />
        <rect x="24" y="82" width="48" height="24" rx="12" fill="#fff" />
        {[38, 48, 58].map((x) => <circle key={x} cx={x} cy="94" r="3" fill={ink} />)}
      </>
    ),
  },
  {
    title: "Expense tracker", mobile: true, tint: "#FFE7A8",
    prompt: "An expense tracker with categories, monthly totals and a spending chart",
    art: (
      <>
        <rect x="56" y="10" width="48" height="96" rx="10" fill="#fff" />
        <rect x="64" y="20" width="22" height="7" rx="3.5" fill={ink} />
        {[22, 36, 16, 44].map((h, i) => <rect key={i} x={64 + i * 8.5} y={94 - h} width="6" height={h} rx="3" fill={i === 3 ? "#FFB31A" : "#F3E2B8"} />)}
      </>
    ),
  },
  {
    title: "Little bookshop", mobile: false, tint: "#E5D8F0",
    prompt: "An online bookshop with a catalogue, book pages and a cart",
    art: (
      <>
        {[["#7A5398", 34, 60], ["#E4683A", 52, 72], ["#2F7D4F", 70, 54], ["#FFB31A", 88, 66], ["#2F6CA3", 106, 58]].map(([f, x, h]) => (
          <rect key={x} x={x} y={92 - Number(h)} width="15" height={h} rx="3" fill={String(f)} />
        ))}
        <rect x="24" y="92" width="112" height="8" rx="4" fill={ink} />
      </>
    ),
  },
  {
    title: "Café page", mobile: false, tint: "#F0DDC8",
    prompt: "A landing page for a neighbourhood café with a menu, opening hours and a contact form",
    art: (
      <>
        <path d="M46 48h56v24a24 24 0 0 1-24 24h-8a24 24 0 0 1-24-24z" fill="#fff" />
        <path d="M102 54h6a11 11 0 0 1 0 22h-7" fill="none" stroke="#fff" strokeWidth="6" />
        <path d="M62 38c-4-6 4-9 0-16M76 38c-4-6 4-9 0-16M90 38c-4-6 4-9 0-16" fill="none" stroke="#8A5A33" strokeWidth="4" strokeLinecap="round" />
      </>
    ),
  },
];

export function ExampleGrid({ onPick }: { onPick: (example: Example) => void }) {
  return (
    <ul className="examples">
      {EXAMPLES.map((e) => (
        <li key={e.title}>
          <button type="button" className="example" onClick={() => onPick(e)}>
            <svg viewBox="0 0 160 116" style={{ background: e.tint }} aria-hidden="true">{e.art}</svg>
            <span className="example-title">{e.title}</span>
            <span className="example-kind">{e.mobile ? "Mobile app" : "Website"}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
