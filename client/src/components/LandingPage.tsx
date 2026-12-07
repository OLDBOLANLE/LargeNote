import { Footer } from './PublicPages';
import { useEffect, useId, useState } from 'react';
import { useTheme } from '../context/ThemeContext';

type LandingPageProps = {
  onSignIn: () => void;
  onRegister: () => void;
};

type ThemeChoice = 'dark' | 'light' | 'system';
type Status = 'working' | 'building' | 'planned';

type IconName =
  'note' | 'folder' | 'search' | 'people' | 'chat' | 'lock' | 'save' | 'palette' | 'device';

const container = 'mx-auto w-full max-w-7xl px-6';

const primaryButton =
  'ln-primary ln-focus inline-flex items-center justify-center rounded-full px-6 py-3 text-sm font-semibold transition-colors';

const secondaryButton =
  'ln-secondary ln-focus inline-flex items-center justify-center rounded-full border px-6 py-3 text-sm font-semibold transition-colors';

const navigation = [
  { label: 'Features', href: '/features' },
  { label: 'Sharing', href: '#sharing' },
  { label: 'Roadmap', href: '#roadmap' },
  { label: 'About', href: '/about' },
  { label: 'FAQ', href: '/faq' },
];

const iconPaths: Record<IconName, string[]> = {
  note: [
    'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z',
    'M14 2v6h6',
    'M8 13h8M8 17h5',
  ],
  folder: ['M3 7V5a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z'],
  search: ['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z', 'M21 21l-4.3-4.3'],
  people: [
    'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2',
    'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
    'M23 21v-2a4 4 0 0 0-3-3.87',
    'M16 3.13a4 4 0 0 1 0 7.75',
  ],
  chat: ['M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z', 'M7 8h10M7 12h6'],
  lock: ['M5 11h14v10H5Z', 'M7 11V7a5 5 0 0 1 10 0v4', 'M12 15v2'],
  save: ['M22 11.08V12a10 10 0 1 1-5.93-9.14', 'M22 4L12 14.01l-3-3'],
  palette: [
    'M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 0-4h-1a2 2 0 0 1 0-4h3a6 6 0 0 0 0-12',
    'M7 10h.01M10 6h.01M16 7h.01',
  ],
  device: ['M3 3h18v14H3Z', 'M8 21h8M12 17v4'],
};

const features: {
  icon: IconName;
  title: string;
  description: string;
  status: Status;
}[] = [
  {
    icon: 'lock',
    title: 'Private accounts',
    description:
      'Create an account, sign in, and return to your workspace after a refresh. Passwords are stored as hashes.',
    status: 'working',
  },
  {
    icon: 'note',
    title: 'Plain-text notes',
    description:
      'Give each note a title and room for your words. Write reminders, revision notes, drafts, and ideas without formatting tools getting in the way.',
    status: 'working',
  },
  {
    icon: 'folder',
    title: 'Folders and unfiled notes',
    description:
      'Group related notes or leave them in Unfiled Notes. Deleting a folder preserves its notes instead of deleting your writing.',
    status: 'working',
  },
  {
    icon: 'search',
    title: 'Search titles and content',
    description:
      'Remember “Friday” but not the title? Search for a word inside the note and narrow results to a specific folder.',
    status: 'working',
  },
  {
    icon: 'save',
    title: 'Autosave with feedback',
    description:
      'See when changes are unsaved, saving, or saved. Failed saves keep your draft in the editor and offer a retry.',
    status: 'working',
  },
  {
    icon: 'palette',
    title: 'Your preferred appearance',
    description:
      'Dark green is our signature. Choose dark, light, or system mode. Save custom background and accent colors to your account.',
    status: 'working',
  },
  {
    icon: 'people',
    title: 'Selected sharing',
    description:
      'Invite people into selected notes while keeping the rest private. Manage access for each collaborator.',
    status: 'working',
  },
  {
    icon: 'chat',
    title: 'Real-time discussions',
    description:
      'Ask questions and discuss next steps beside a shared note. Saved messages will help people catch up.',
    status: 'working',
  },
  {
    icon: 'lock',
    title: 'Independent chat permissions',
    description:
      'Decide who can post, who can read the discussion, and who has no chat access, separately from access to the note.',
    status: 'working',
  },
];

const audiences = [
  {
    name: 'Students',
    heading: 'Keep revision private. Share the plan.',
    description:
      'Keep your revision notes to yourself. Share an assignment plan so teammates can discuss responsibilities and suggest updates.',
    example: 'Private revision notes + a shared assignment plan',
  },
  {
    name: 'Authors',
    heading: 'Invite feedback. Keep your voice.',
    description:
      'Organize chapter drafts and invite reviewers into selected notes. Keep their feedback beside the writing it refers to.',
    example: 'A chapter draft + a discussion with your reviewer',
  },
  {
    name: 'Teams',
    heading: 'One plan. One place to discuss it.',
    description:
      'Keep meeting notes and project plans together, with the discussion about next steps close to the work.',
    example: 'Meeting notes + shared decisions and next steps',
  },
  {
    name: 'Individuals',
    heading: 'A place for the small things.',
    description:
      'Shopping lists, reminders, and half-formed ideas. Your notes stay personal unless you choose to share them.',
    example: 'Everyday lists + ideas worth coming back to',
  },
];

const roadmap = [
  {
    phase: 'Phase 1',
    title: 'Your personal notebook',
    description: 'Accounts, folders, plain-text notes, search, autosave, and appearance settings.',
  },
  {
    phase: 'Phase 2',
    title: 'Sharing and discussion',
    description:
      'Invitations, shared-note access, real-time chat, and independent discussion permissions.',
  },
  {
    phase: 'Further collaboration',
    title: 'Review before changes become final',
    description:
      'Suggested edits, owner approval, change history, and ownership handover are included with version checks and an account-deletion handover process.',
  },
];

const faqs = [
  {
    question: 'Can I use LARGENOTE by myself?',
    answer:
      'Yes. Personal notes come first. Sharing is optional, and a note stays private unless you choose to invite someone.',
  },
  {
    question: 'Who controls a shared note?',
    answer:
      'The collaboration system gives the owner control over invitations, note permissions, and chat permissions.',
  },
  {
    question: 'Can someone chat without editing?',
    answer:
      'Yes, that is part of the collaboration plan. Someone can have read-only note access while being allowed to post in its discussion.',
  },
  {
    question: 'How will suggested edits work?',
    answer:
      'The review-and-merge concept lets collaborators submit suggestions for the owner to approve. The interactive example demonstrates the idea; it is not connected to live collaboration.',
  },
  {
    question: 'What happens when chat access is removed?',
    answer:
      'Chat access and note access will be separate. The exact rules for retaining access to earlier messages still need to be finalized before implementation.',
  },
  {
    question: 'Can I use LARGENOTE offline?',
    answer:
      'Offline support is not included in the current version. Loading your workspace, saving notes, and live chat require an internet connection.',
  },
  {
    question: 'Does the editor support formatting?',
    answer:
      'The editor uses plain text with a separate title. Bold text, embedded images, and rich-text headings are not part of the initial editor.',
  },
  {
    question: 'Are all these features available now?',
    answer:
      'Not yet. LARGENOTE is being built and tested in stages. Sharing and chat are included; live email delivery requires SMTP configuration. The roadmap and feature labels distinguish the current work from upcoming features.',
  },
];

const pageStyles = `
  @import url('https://fonts.googleapis.com/css2?family=Literata:opsz,wght@7..72,400..700&family=Schibsted+Grotesk:wght@400..800&display=swap');

  .ln-root {
    --ln-page: #041C16;
    --ln-panel: #0A3026;
    --ln-card: rgba(255, 255, 255, 0.025);
    --ln-text: #FFFFFF;
    --ln-muted: rgba(209, 250, 229, 0.7);
    --ln-accent: #6EE7B7;
    --ln-border: rgba(255, 255, 255, 0.15);
    --ln-warning: #FCD34D;
    --ln-danger: #FDA4AF;
    --ln-shadow: rgba(0, 0, 0, 0.4);

    color: var(--ln-text);
    background: var(--ln-page);
    color-scheme: dark;
    font-family: 'Schibsted Grotesk', system-ui, sans-serif;
  }

  .ln-root[data-theme='light'] {
    --ln-page: #F1F8F3;
    --ln-panel: #E4F0E8;
    --ln-card: #FFFFFF;
    --ln-text: #123D2D;
    --ln-muted: #426451;
    --ln-accent: #12633F;
    --ln-border: #C5DDCD;
    --ln-warning: #92400E;
    --ln-danger: #9F1239;
    --ln-shadow: rgba(18, 61, 45, 0.15);
    color-scheme: light;
  }

  .ln-serif {
    font-family: 'Literata', Georgia, serif;
  }

  .ln-panel {
    background-color: var(--ln-panel);
  }

  .ln-card {
    background-color: var(--ln-card);
  }

  .ln-muted {
    color: var(--ln-muted);
  }

  .ln-accent {
    color: var(--ln-accent);
  }

  .ln-border {
    border-color: var(--ln-border);
  }

  .ln-header {
    background-color: color-mix(
      in srgb,
      var(--ln-page) 95%,
      transparent
    );
  }

  .ln-soft {
    background-color: color-mix(
      in srgb,
      var(--ln-accent) 12%,
      transparent
    );
  }

  .ln-primary {
    background: #6EE7B7;
    color: #041C16;
  }

  .ln-primary:hover {
    background: #A7F3D0;
  }

  .ln-secondary {
    border-color: var(--ln-border);
    color: var(--ln-text);
  }

  .ln-secondary:hover {
    border-color: var(--ln-accent);
    background-color: color-mix(
      in srgb,
      var(--ln-accent) 8%,
      transparent
    );
  }

  .ln-focus:focus-visible {
    outline: 2px solid var(--ln-accent);
    outline-offset: 4px;
  }

  .ln-status-planned {
    color: var(--ln-warning);
    border: 1px solid currentColor;
  }

  .ln-status-building {
    color: var(--ln-accent);
    border: 1px solid var(--ln-border);
  }

  .ln-status-working {
    color: #041C16;
    background-color: #6EE7B7;
  }

  .ln-shadow {
    box-shadow: 0 24px 60px -24px var(--ln-shadow);
  }

  .ln-glow {
    background: radial-gradient(
      ellipse at top left,
      color-mix(in srgb, var(--ln-accent) 12%, transparent),
      transparent 65%
    );
  }

  .ln-option[aria-pressed='true'] {
    background-color: #6EE7B7;
    color: #041C16;
    border-color: #6EE7B7;
  }

  .ln-insertion {
    background-color: color-mix(
      in srgb,
      var(--ln-accent) 18%,
      transparent
    );
    text-decoration: none;
  }

  .ln-deletion {
    color: var(--ln-danger);
    background-color: color-mix(
      in srgb,
      var(--ln-danger) 12%,
      transparent
    );
  }

  .ln-root summary::-webkit-details-marker {
    display: none;
  }

  @media (prefers-reduced-motion: no-preference) {
    html {
      scroll-behavior: smooth;
    }
  }
`;

function Icon({ name }: { name: IconName }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
      focusable="false"
    >
      {iconPaths[name].map((path) => (
        <path key={path} d={path} />
      ))}
    </svg>
  );
}

function BrandMark() {
  return (
    <span className="ln-primary flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
      <svg viewBox="0 0 32 32" fill="none" className="h-7 w-7" aria-hidden="true">
        <path
          d="M9 7v18h15M16 8h8M16 14h6"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

function StatusChip({ status }: { status: Status }) {
  const labels: Record<Status, string> = {
    working: 'Working',
    building: 'In progress',
    planned: 'Planned',
  };

  return (
    <span
      className={`ln-status-${status} inline-flex rounded-full px-2.5 py-1 text-xs font-medium`}
    >
      {labels[status]}
    </span>
  );
}

function ThemeSwitch({
  choice,
  onChange,
}: {
  choice: ThemeChoice;
  onChange: (next: ThemeChoice) => void;
}) {
  const choices: ThemeChoice[] = ['dark', 'light', 'system'];

  return (
    <div
      role="group"
      aria-label="Color theme"
      className="ln-border inline-flex rounded-full border p-1"
    >
      {choices.map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => onChange(option)}
          aria-pressed={choice === option}
          className="ln-option ln-focus rounded-full px-3 py-1.5 text-xs capitalize"
        >
          {option}
        </button>
      ))}
    </div>
  );
}

function NoteReviewDemo() {
  const [review, setReview] = useState<'pending' | 'merged' | 'kept'>('pending');

  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (review !== 'merged') return;

    setSaving(true);

    const timer = window.setTimeout(() => {
      setSaving(false);
    }, 800);

    return () => window.clearTimeout(timer);
  }, [review]);

  function resetDemo() {
    setSaving(false);
    setReview('pending');
  }

  return (
    <figure>
      <div className="ln-panel ln-border ln-shadow overflow-hidden rounded-2xl border">
        <div className="ln-border flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
          <p className="ln-muted flex items-center gap-2 text-xs">
            <Icon name="folder" />
            Manuscript / Chapter 3
          </p>

          <p role="status" className="ln-muted text-xs">
            {saving ? 'Saving in demo…' : 'Demo · no real data saved'}
          </p>
        </div>

        <ul className="ln-border flex flex-wrap gap-2 border-b px-5 py-3">
          {[
            { name: 'You', role: 'Owner' },
            { name: 'Tunde', role: 'Suggests edits' },
            { name: 'Amaka', role: 'Reads and chats' },
          ].map((person) => (
            <li
              key={person.name}
              className="ln-card ln-border rounded-full border px-3 py-1.5 text-xs"
            >
              {person.name}
              <span className="ln-muted ml-2">{person.role}</span>
            </li>
          ))}
        </ul>

        <div className="p-6 sm:p-8">
          <h2 className="ln-serif text-xl font-semibold">Chapter 3: The river road</h2>

          <p className="ln-serif mt-5 text-base leading-8">
            Ada reached the river road just before dusk. She had{' '}
            {review === 'pending' ? (
              <>
                <del className="ln-deletion rounded px-1">recieved</del>{' '}
                <ins className="ln-insertion rounded px-1">received</ins>
              </>
            ) : review === 'merged' ? (
              'received'
            ) : (
              'recieved'
            )}{' '}
            the letter two days earlier, but{' '}
            {review === 'pending' ? (
              <>
                <del className="ln-deletion rounded px-1">she did not open it</del>{' '}
                <ins className="ln-insertion rounded px-1">she waited to open it</ins>
              </>
            ) : review === 'merged' ? (
              'she waited to open it'
            ) : (
              'she did not open it'
            )}{' '}
            until the market lanterns were lit.
          </p>

          <div className="ln-soft ln-border mt-6 rounded-xl border p-4">
            {review === 'pending' ? (
              <>
                <p className="text-sm font-medium">Tunde suggested two changes.</p>

                <p className="ln-muted mt-2 text-sm leading-6">
                  Your original stays unchanged until you approve.
                </p>

                <div className="mt-4 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => setReview('merged')}
                    className={primaryButton}
                  >
                    Merge changes
                  </button>

                  <button
                    type="button"
                    onClick={() => setReview('kept')}
                    className={secondaryButton}
                  >
                    Keep original
                  </button>
                </div>
              </>
            ) : (
              <div role="status">
                <p className="text-sm leading-6">
                  {review === 'merged'
                    ? 'Demo: Tunde’s changes were merged.'
                    : 'Demo: your original wording was kept.'}
                </p>

                <button
                  type="button"
                  onClick={resetDemo}
                  className="ln-accent ln-focus mt-3 rounded text-sm underline underline-offset-4"
                >
                  Reset demo
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="ln-border border-t px-6 py-5">
          <h3 className="flex items-center gap-2 text-sm font-medium">
            <Icon name="chat" />
            Discussion
          </h3>

          <div className="mt-4 space-y-4 text-sm">
            <div>
              <p className="font-medium">
                Tunde <span className="ln-muted text-xs">Editor</span>
              </p>
              <p className="ln-muted mt-1 leading-6">
                Fixed a spelling slip and tightened the sentence. Please check it.
              </p>
            </div>

            <div>
              <p className="font-medium">
                Amaka <span className="ln-muted text-xs">Reviewer</span>
              </p>
              <p className="ln-muted mt-1 leading-6">
                The lantern line is lovely. Should she open the letter here?
              </p>
            </div>
          </div>
        </div>
      </div>

      <figcaption className="ln-muted mt-3 text-xs leading-5">
        Interactive example. This demonstration does not change real notes or send messages.
      </figcaption>
    </figure>
  );
}

function AccessPlayground() {
  const id = useId();

  const [noteAccess, setNoteAccess] = useState<'read' | 'suggest'>('suggest');

  const [chatAccess, setChatAccess] = useState<'none' | 'read' | 'post'>('post');

  const abilities = [
    { label: 'Read the note', allowed: true },
    {
      label: 'Submit suggested edits',
      allowed: noteAccess === 'suggest',
    },
    {
      label: 'Read the discussion',
      allowed: chatAccess !== 'none',
    },
    {
      label: 'Post in the discussion',
      allowed: chatAccess === 'post',
    },
  ];

  return (
    <div className="ln-card ln-border rounded-2xl border p-6 sm:p-8">
      <h3 className="ln-serif text-2xl font-semibold">Try the access settings</h3>

      <p className="ln-muted mt-3 text-sm leading-7">
        Editing and discussion are separate choices for each collaborator.
      </p>

      <fieldset className="mt-6">
        <legend className="text-sm font-medium">Note access</legend>

        <div className="mt-3 space-y-3">
          {[
            { value: 'read' as const, label: 'Read only' },
            {
              value: 'suggest' as const,
              label: 'Read and suggest edits',
            },
          ].map((option) => (
            <label key={option.value} className="flex cursor-pointer items-center gap-3 text-sm">
              <input
                type="radio"
                name={`${id}-note`}
                checked={noteAccess === option.value}
                onChange={() => setNoteAccess(option.value)}
                className="accent-emerald-500"
              />
              {option.label}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-6">
        <legend className="text-sm font-medium">Chat access</legend>

        <div className="mt-3 space-y-3">
          {[
            { value: 'none' as const, label: 'No chat' },
            { value: 'read' as const, label: 'Read only' },
            { value: 'post' as const, label: 'Read and post' },
          ].map((option) => (
            <label key={option.value} className="flex cursor-pointer items-center gap-3 text-sm">
              <input
                type="radio"
                name={`${id}-chat`}
                checked={chatAccess === option.value}
                onChange={() => setChatAccess(option.value)}
                className="accent-emerald-500"
              />
              {option.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div aria-live="polite" className="ln-soft ln-border mt-7 rounded-xl border p-5">
        <p className="text-sm font-medium">Someone with these settings:</p>

        <ul className="mt-3 space-y-3 text-sm">
          {abilities.map((ability) => (
            <li key={ability.label} className="flex gap-3">
              <span aria-hidden="true" className="ln-accent">
                {ability.allowed ? '✓' : '—'}
              </span>

              <span>
                <span className="sr-only">{ability.allowed ? 'Can: ' : 'Cannot: '}</span>
                {ability.label}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <p className="ln-muted mt-4 text-xs leading-6">
        Concept preview only. Changes here do not update real collaborator permissions.
      </p>
    </div>
  );
}

function AudienceExamples() {
  const [selected, setSelected] = useState(0);
  const audience = audiences[selected];

  return (
    <div className="mt-10 grid gap-8 md:grid-cols-[210px_minmax(0,1fr)]">
      <div role="group" aria-label="Choose an example" className="flex flex-wrap gap-2 md:flex-col">
        {audiences.map((item, index) => (
          <button
            key={item.name}
            type="button"
            aria-pressed={selected === index}
            onClick={() => setSelected(index)}
            className="ln-option ln-border ln-focus rounded-xl border px-5 py-3 text-left text-sm"
          >
            {item.name}
          </button>
        ))}
      </div>

      <div aria-live="polite">
        <h3 className="ln-serif text-2xl font-semibold sm:text-3xl">{audience.heading}</h3>

        <p className="ln-muted mt-4 max-w-xl leading-8">{audience.description}</p>

        <p className="ln-soft ln-border mt-6 rounded-xl border p-4 text-sm leading-7">
          {audience.example}
        </p>
      </div>
    </div>
  );
}

export default function LandingPage({ onSignIn, onRegister }: LandingPageProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  // This comes from ThemeContext.tsx.
  const { choice, resolved, update } = useTheme();

  const mobileMenuId = useId();

  useEffect(() => {
    if (!menuOpen) return;

    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    }

    window.addEventListener('keydown', handleKey);

    return () => window.removeEventListener('keydown', handleKey);
  }, [menuOpen]);

  function register() {
    setMenuOpen(false);
    onRegister();
  }

  function signIn() {
    setMenuOpen(false);
    onSignIn();
  }

  return (
    <div
      id="home"
      data-theme={resolved}
      className="ln-root min-h-screen overflow-x-clip antialiased"
    >
      <style>{pageStyles}</style>

      <a
        href="#main-content"
        className="ln-primary sr-only fixed left-4 top-4 z-50 rounded-lg px-4 py-3 focus:not-sr-only"
      >
        Skip to content
      </a>

      {/* Navigation */}
      <header className="ln-header ln-border sticky top-0 z-30 border-b backdrop-blur-xl">
        <div className={`${container} flex items-center justify-between gap-4 py-4`}>
          <a
            href="#home"
            aria-label="LARGENOTE home"
            className="ln-focus flex items-center gap-3 rounded-lg"
          >
            <BrandMark />
            <span className="font-bold tracking-[0.15em]">LARGENOTE</span>
          </a>

          <nav aria-label="Main navigation" className="hidden items-center gap-5 text-sm xl:flex">
            {navigation.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="ln-muted ln-focus rounded hover:underline"
              >
                {item.label}
              </a>
            ))}

            <ThemeSwitch choice={choice} onChange={update} />

            <button type="button" onClick={signIn} className="ln-focus rounded hover:underline">
              Sign in
            </button>

            <button type="button" onClick={register} className={primaryButton}>
              Create an account
            </button>
          </nav>

          <button
            type="button"
            aria-expanded={menuOpen}
            aria-controls={mobileMenuId}
            onClick={() => setMenuOpen((current) => !current)}
            className="ln-secondary ln-focus rounded-lg border px-3 py-2 text-sm xl:hidden"
          >
            {menuOpen ? 'Close' : 'Menu'}
          </button>
        </div>

        {menuOpen && (
          <nav
            id={mobileMenuId}
            aria-label="Mobile navigation"
            className={`${container} ln-border space-y-2 border-t py-5 xl:hidden`}
          >
            {navigation.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="ln-focus block rounded-lg px-3 py-2 text-sm"
              >
                {item.label}
              </a>
            ))}

            <div className="py-3">
              <ThemeSwitch choice={choice} onChange={update} />
            </div>

            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={register} className={primaryButton}>
                Create an account
              </button>

              <button type="button" onClick={signIn} className={secondaryButton}>
                Sign in
              </button>
            </div>
          </nav>
        )}
      </header>

      <main id="main-content">
        {/* Hero */}
        <section aria-labelledby="hero-heading" className="relative">
          <div aria-hidden="true" className="ln-glow pointer-events-none absolute inset-0" />

          <div
            className={`${container} relative grid items-center gap-14 py-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:py-24`}
          >
            <div>
              <p className="ln-accent text-xs font-semibold uppercase tracking-[0.2em]">
                Personal notes. Shared possibilities.
              </p>

              <h1
                id="hero-heading"
                className="ln-serif mt-5 text-4xl font-semibold leading-[1.12] tracking-tight sm:text-5xl xl:text-6xl"
              >
                Share a note without handing it over.
              </h1>

              <p className="ln-muted mt-6 max-w-lg text-lg leading-8">
                Keep personal notes private. We’re building a space to invite people into selected
                notes, discuss ideas beside the text, and stay in control of the work you share.
              </p>

              <div className="mt-8 flex flex-wrap gap-4">
                <button type="button" onClick={register} className={primaryButton}>
                  Create an account
                </button>

                <a href="#sharing" className={secondaryButton}>
                  Explore sharing
                </a>
              </div>

              <p className="ln-muted mt-6 text-sm leading-7">
                Private notes, reviewed suggestions, and real-time discussions.
              </p>
            </div>

            <NoteReviewDemo />
          </div>
        </section>

        {/* The problem */}
        <section className="ln-panel ln-border border-y">
          <div className={`${container} grid gap-10 py-16 md:grid-cols-2`}>
            <h2 className="ln-serif text-3xl font-semibold leading-tight sm:text-4xl">
              Your notes live in one place.
              <br />
              The conversation lives in another.
            </h2>

            <ul className="space-y-6">
              {[
                {
                  title: 'Deadlines get buried in group chats.',
                  text: 'The note says Friday. The discussion has already moved on.',
                },
                {
                  title: 'Feedback ends up far from the draft.',
                  text: 'A comment in one app, the text in another, and another copy by email.',
                },
                {
                  title: 'Sharing should come with clear choices.',
                  text: 'Reading, suggesting changes, and chatting do not have to mean the same thing.',
                },
              ].map((problem) => (
                <li key={problem.title} className="ln-border border-l-2 pl-5">
                  <h3 className="font-medium">{problem.title}</h3>
                  <p className="ln-muted mt-2 text-sm leading-7">{problem.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Features */}
        <section
          id="features"
          aria-labelledby="features-heading"
          className={`${container} scroll-mt-28 py-20`}
        >
          <p className="ln-accent text-xs font-semibold uppercase tracking-[0.2em]">Features</p>

          <h2
            id="features-heading"
            className="ln-serif mt-4 max-w-2xl text-3xl font-semibold leading-tight sm:text-4xl"
          >
            A notebook first.
            <br />A workspace when you need one.
          </h2>

          <p className="ln-muted mt-5 max-w-2xl leading-8">
            A private writing space is the foundation. Shared notes and discussion build on that
            foundation. Feature labels describe the included capabilities.
          </p>

          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <article key={feature.title} className="ln-card ln-border rounded-2xl border p-6">
                <div className="flex items-center justify-between gap-3">
                  <span className="ln-soft ln-accent rounded-xl p-3">
                    <Icon name={feature.icon} />
                  </span>

                  <StatusChip status={feature.status} />
                </div>

                <h3 className="mt-6 text-lg font-semibold">{feature.title}</h3>

                <p className="ln-muted mt-3 text-sm leading-7">{feature.description}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Sharing */}
        <section
          id="sharing"
          aria-labelledby="sharing-heading"
          className="ln-panel ln-border scroll-mt-24 border-y py-20"
        >
          <div className={container}>
            <p className="ln-accent text-xs font-semibold uppercase tracking-[0.2em]">
              Planned collaboration
            </p>

            <h2
              id="sharing-heading"
              className="ln-serif mt-4 max-w-2xl text-3xl font-semibold leading-tight sm:text-4xl"
            >
              You own the note.
              <br />
              You choose how others contribute.
            </h2>

            <div className="mt-12 grid items-start gap-12 lg:grid-cols-2">
              <ol className="space-y-8">
                {[
                  {
                    title: 'Invite',
                    text: 'Choose which note to share and who should have access.',
                  },
                  {
                    title: 'Set permissions',
                    text: 'Choose note access separately from the ability to read or post in the discussion.',
                  },
                  {
                    title: 'Review contributions',
                    text: 'Collaborators submit suggested changes for the owner to compare, approve or reject.',
                  },
                ].map((step, index) => (
                  <li key={step.title} className="flex gap-5">
                    <span className="ln-soft ln-accent flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-semibold">
                      {index + 1}
                    </span>

                    <div>
                      <h3 className="font-medium">{step.title}</h3>
                      <p className="ln-muted mt-2 max-w-md text-sm leading-7">{step.text}</p>
                    </div>
                  </li>
                ))}

                <li className="ln-muted text-xs leading-6">
                  These examples illustrate the sharing controls available inside the workspace.
                </li>
              </ol>

              <AccessPlayground />
            </div>
          </div>
        </section>

        {/* Examples */}
        <section aria-labelledby="audience-heading" className={`${container} py-20`}>
          <h2 id="audience-heading" className="ln-serif text-3xl font-semibold sm:text-4xl">
            Different days. Different notes.
          </h2>

          <AudienceExamples />
        </section>

        {/* Roadmap */}
        <section
          id="roadmap"
          aria-labelledby="roadmap-heading"
          className="ln-panel ln-border scroll-mt-24 border-y py-20"
        >
          <div className={container}>
            <p className="ln-accent text-xs font-semibold uppercase tracking-[0.2em]">
              Building in stages
            </p>

            <h2 id="roadmap-heading" className="ln-serif mt-4 text-3xl font-semibold sm:text-4xl">
              A clear view of what comes next.
            </h2>

            <ol className="mt-10 grid gap-5 md:grid-cols-3">
              {roadmap.map((phase) => (
                <li key={phase.phase} className="ln-card ln-border rounded-2xl border p-7">
                  <p className="ln-accent text-sm font-medium">{phase.phase}</p>

                  <h3 className="ln-serif mt-4 text-2xl font-semibold">{phase.title}</h3>

                  <p className="ln-muted mt-4 text-sm leading-7">{phase.description}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* About */}
        <section
          id="about"
          aria-labelledby="about-heading"
          className={`${container} grid scroll-mt-28 gap-10 py-20 md:grid-cols-2`}
        >
          <h2
            id="about-heading"
            className="ln-serif text-3xl font-semibold leading-tight sm:text-4xl"
          >
            Private when it’s personal.
            <br />
            Shared when you’re ready.
          </h2>

          <div className="ln-muted space-y-5 leading-8">
            <p>
              LARGENOTE started with two everyday problems: remembering where important notes were
              saved, and discussing work somewhere separate from the work itself.
            </p>

            <p>
              We’re building around two ways of working. Keep a private space for your thoughts, or
              share selected notes when you want others to contribute.
            </p>

            <p>
              A student can keep revision notes private. An author can invite feedback on a chapter.
              A team can discuss its next steps beside the plan.
            </p>
          </div>
        </section>

        {/* FAQ */}
        <section
          id="faq"
          aria-labelledby="faq-heading"
          className="ln-panel ln-border scroll-mt-24 border-y py-20"
        >
          <div className="mx-auto max-w-3xl px-6">
            <h2 id="faq-heading" className="ln-serif text-3xl font-semibold sm:text-4xl">
              Questions before you begin.
            </h2>

            <div className="mt-8">
              {faqs.map((faq) => (
                <details key={faq.question} className="ln-border group border-t py-5">
                  <summary className="ln-focus flex cursor-pointer list-none items-center justify-between gap-5 rounded font-medium">
                    {faq.question}

                    <span
                      aria-hidden="true"
                      className="ln-accent text-xl transition-transform group-open:rotate-45 motion-reduce:transition-none"
                    >
                      +
                    </span>
                  </summary>

                  <p className="ln-muted mt-4 pr-6 text-sm leading-7">{faq.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Final invitation */}
        <section className={`${container} py-20`}>
          <div className="ln-soft ln-border rounded-3xl border px-6 py-14 text-center">
            <h2 className="ln-serif text-3xl font-semibold sm:text-4xl">
              Your next idea deserves a place.
            </h2>

            <p className="ln-muted mx-auto mt-4 max-w-lg leading-8">
              Start with your own private space. Share selected work as LARGENOTE’s collaboration
              features develop.
            </p>

            <button type="button" onClick={register} className={`mt-7 ${primaryButton}`}>
              Create an account
            </button>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
