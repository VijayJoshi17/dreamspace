import { LogOut, Mail, RefreshCw } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { sendLink, signOut, sync, useAccount } from '../store/account';
import { Dialog } from './Dialog';

export function AccountDialog() {
  const { open, setOpen, user } = useAccount();
  return (
    <Dialog
      open={open}
      narrow
      title={user ? 'Your account' : 'Save your homes online'}
      onClose={() => setOpen(false)}
    >
      {user ? <Account email={user.email} /> : <SignIn />}
    </Dialog>
  );
}

function SignIn() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(useAccount.getState().problem);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const error = await sendLink(email.trim());
    setBusy(false);
    setProblem(error);
    setSent(error === null);
  }

  if (sent) {
    return (
      <div className="account" role="status">
        <p>
          We sent a link to <strong>{email.trim()}</strong>. Open it in this browser to sign in.
        </p>
        <p className="hint">Nothing there after a minute? Look in your spam folder.</p>
        <div>
          <button type="button" className="button" onClick={() => setSent(false)}>
            Use another address
          </button>
        </div>
      </div>
    );
  }
  return (
    <form className="account" onSubmit={submit}>
      <p className="hint">
        The homes in this browser are added to your account, and you find them again wherever you
        sign in. There is no password: you get a link by email.
      </p>
      <label>
        Email
        <input
          type="email"
          required
          // The attribute, which React does not set, is what an opening dialog looks for.
          ref={(input) => input?.setAttribute('autofocus', '')}
          autoComplete="email"
          maxLength={254}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
      <div>
        <button type="submit" className="button primary" aria-disabled={busy}>
          <Mail size={16} /> {busy ? 'Sending…' : 'Send link'}
        </button>
      </div>
    </form>
  );
}

const STATE = {
  synced: 'All homes are saved online',
  syncing: 'Saving online…',
  offline: 'No connection. Your homes are saved here and will follow later',
  problem: 'Not everything is saved online yet',
};

function Account({ email }: { email: string }) {
  const { state, problem } = useAccount();
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <div className="account">
      <p>
        Signed in as <strong>{email}</strong>
      </p>
      <p className="hint" role="status">
        {STATE[state]}
      </p>
      {(failed ?? problem) && (
        <p className="error" role="alert">
          {failed ?? problem}
        </p>
      )}
      <div>
        <button type="button" className="button" onClick={() => void sync()}>
          <RefreshCw size={16} /> Check now
        </button>
        <button type="button" className="button" onClick={async () => setFailed(await signOut())}>
          <LogOut size={16} /> Sign out
        </button>
      </div>
      <p className="hint">After signing out, your homes also stay in this browser.</p>
    </div>
  );
}
