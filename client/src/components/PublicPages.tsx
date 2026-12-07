import { Link } from 'react-router-dom';
import { FileText, Users, MessageSquare, ShieldCheck, CloudOff, History } from 'lucide-react';
const navigation = [
  ['/features', 'Features'],
  ['/about', 'About'],
  ['/faq', 'FAQ'],
];
export function Footer() {
  return (
    <footer className="site-footer">
      <div>
        <Link className="brand" to="/">
          LARGENOTE
        </Link>
        <p>
          A private place to write.
          <br />A thoughtful place to work together.
        </p>
      </div>
      <nav aria-label="Product">
        <h3>Product</h3>
        {navigation.map(([href, label]) => (
          <Link key={href} to={href}>
            {label}
          </Link>
        ))}
        <Link to="/app">Workspace</Link>
      </nav>
      <nav aria-label="Account">
        <h3>Your account</h3>
        <Link to="/signup">Create an account</Link>
        <Link to="/signin">Sign in</Link>
        <Link to="/forgot-password">Password recovery</Link>
      </nav>
      <nav aria-label="Legal">
        <h3>Information</h3>
        <Link to="/privacy">Privacy</Link>
        <Link to="/terms">Terms</Link>
        <Link to="/contact">Contact</Link>
      </nav>
      <p className="footer-bottom">
        © {new Date().getFullYear()} LARGENOTE. Built for words worth keeping.
      </p>
    </footer>
  );
}
export function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="site-header">
        <Link to="/" className="brand">
          LARGENOTE
        </Link>
        <nav>
          {navigation.map(([href, label]) => (
            <Link key={href} to={href}>
              {label}
            </Link>
          ))}
          <Link className="secondary button-link" to="/signin">
            Sign in
          </Link>
          <Link className="button-link" to="/signup">
            Get started
          </Link>
        </nav>
      </header>
      {children}
      <Footer />
    </>
  );
}
const features = [
  {
    icon: FileText,
    title: 'Your own notebook',
    text: 'Rich-text notes, folders, search, autosave, attachments, exports, and a separate trash view. Personal notes stay private until you share them.',
  },
  {
    icon: Users,
    title: 'Share selected work',
    text: 'Invite registered users or share with a group. Owners manage membership and grant note permissions separately from discussion permissions.',
  },
  {
    icon: MessageSquare,
    title: 'Conversations beside the work',
    text: 'Group chat and note discussions deliver messages in real time, with saved history, timestamps, typing indicators and online presence.',
  },
  {
    icon: ShieldCheck,
    title: 'Review before merging',
    text: 'Collaborators suggest edits. Owners compare, approve or reject them. A stale suggestion cannot overwrite a newer version.',
  },
  {
    icon: CloudOff,
    title: 'Keep writing offline',
    text: 'Previously cached notes and local drafts are available without a connection. Reconnect to save; version conflicts preserve your draft for review.',
  },
  {
    icon: History,
    title: 'A history you can return to',
    text: 'Inspect earlier versions, restore one as a new version, recover trashed notes, and trace suggestions and ownership changes.',
  },
];
export default function PublicPage({ kind }: { kind: string }) {
  const headings: Record<string, string> = {
    features: 'A notebook first. A workspace when you need one.',
    about: 'Private when it’s personal. Shared when you’re ready.',
    faq: 'Questions before you begin.',
    privacy: 'Your privacy matters.',
    terms: 'Using LARGENOTE.',
    contact: 'Get in touch.',
  };
  return (
    <PublicLayout>
      <main className="public-page">
        <p className="eyebrow">LARGENOTE / {kind}</p>
        <h1>{headings[kind]}</h1>
        {kind === 'features' ? (
          <div className="feature-grid">
            {features.map((f) => (
              <article className="panel" key={f.title}>
                <f.icon size={28} />
                <h2>{f.title}</h2>
                <p>{f.text}</p>
              </article>
            ))}
          </div>
        ) : kind === 'about' ? (
          <div className="prose">
            <p className="lead">Important thoughts deserve more than a forgotten message thread.</p>
            <p>
              LARGENOTE brings personal writing and thoughtful collaboration together. Keep your own
              workspace, then share the particular note that needs another perspective.
            </p>
            <p>
              A student can organize revision notes, an author can invite feedback on a chapter, and
              a team can discuss the plan beside the plan itself.
            </p>
            <h2>Control without complication</h2>
            <p>
              Reading a note, suggesting an edit, and posting in chat are different
              responsibilities. LARGENOTE keeps those permissions separate.
            </p>
            <h2>Made to feel like your space</h2>
            <p>
              Dark green is our signature. Light mode, system mode and custom account colors let you
              make the workspace comfortable for you.
            </p>
          </div>
        ) : kind === 'faq' ? (
          <div className="prose">
            {[
              ['Can I work alone?', 'Yes. Sharing is optional. Your personal notes are private.'],
              [
                'Do editors directly change my original?',
                'Collaborators submit suggested edits. The owner reviews them and decides whether to merge.',
              ],
              [
                'Can someone chat without editing?',
                'Yes. Note access and chat access are controlled separately.',
              ],
              [
                'What happens when chat access is removed?',
                'All access to the discussion is blocked, including its history. Existing note access is unchanged. Previously downloaded data cannot be remotely erased.',
              ],
              [
                'What happens offline?',
                'The installed web app can open cached notes. Drafts remain on this device and synchronize when the editor is open and connectivity returns. Conflicts require review.',
              ],
              [
                'How do exports work?',
                'Export a note as text, Markdown, HTML, PDF, Word DOCX, or a JSON backup. PDF uses standard fonts; complex scripts may require a suitable embedded font.',
              ],
              [
                'Can I recover deleted notes?',
                'Notes moved to Trash can be restored. Permanent deletion cannot be undone.',
              ],
              [
                'Can I delete my account?',
                'Yes, after transferring or deleting owned groups and shared notes. The account page explains the required steps.',
              ],
              [
                'Is SMS verification required?',
                'No. LARGENOTE uses email/password login and password recovery. No email or SMS verification is required; phone numbers are collected at signup.',
              ],
            ].map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        ) : kind === 'privacy' ? (
          <div className="prose">
            <p>
              This deployment stores account details, note content, attachments, messages, settings,
              and session records to provide the application.
            </p>
            <p>
              Only authorized accounts can access private server content. Sharing grants selected
              people access. Permission revocation cannot erase copies already downloaded or cached
              on another device.
            </p>
            <p>
              Offline drafts are stored in your browser. Use a trusted device and clear browser
              storage when leaving a shared computer. The server does not provide end-to-end
              encryption.
            </p>
            <p>
              Email delivery uses the SMTP provider configured by this deployment’s operator.
              Contact the operator for retention and privacy requests. This operational notice
              should be reviewed for the operator’s jurisdiction before public launch.
            </p>
          </div>
        ) : kind === 'terms' ? (
          <div className="prose">
            <p>
              Only upload content you have the right to store and share. Keep your credentials
              private and respect other members’ access settings.
            </p>
            <p>
              Back up important work using exports. Permanent deletion is irreversible. Availability
              depends on this deployment’s hosting, storage and email services.
            </p>
            <p>
              The deployment operator must provide their identity, applicable legal terms, and
              support arrangements before offering this service publicly.
            </p>
          </div>
        ) : (
          <div className="prose">
            <p>
              For account, hosting, or privacy support, contact the administrator who provided your
              LARGENOTE address.
            </p>
            <p>
              This self-hosted project does not include a fictional support inbox. The operator can
              add their actual support address here before launch.
            </p>
          </div>
        )}
      </main>
    </PublicLayout>
  );
}
