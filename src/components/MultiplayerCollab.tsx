import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Copy, FileText, LogIn, Plus, Send, Users, Wifi } from 'lucide-react';
import {
  Timestamp,
  addDoc,
  arrayUnion,
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { useAuth } from './AuthContext';
import { db } from '../lib/firebase';

interface RoomRecord {
  ownerUid: string;
  inviteCode: string;
  memberUids: string[];
  memberRoles: Record<string, 'owner' | 'editor' | 'viewer'>;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

interface MessageRecord {
  id: string;
  authorUid: string;
  authorName: string;
  message: string;
  createdAt?: Timestamp;
}

export const MultiplayerCollab: React.FC = () => {
  const { user, loading: authLoading, signInWithGoogle } = useAuth();
  const [roomId, setRoomId] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomRecord | null>(null);
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [inviteInput, setInviteInput] = useState('');
  const [messageInput, setMessageInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!roomId || !user) {
      setRoom(null);
      setMessages([]);
      return;
    }

    const roomRef = doc(db, 'collab_rooms', roomId);
    const stopRoom = onSnapshot(roomRef, (snapshot) => {
      if (!snapshot.exists()) {
        setRoom(null);
        setError('This collaboration room no longer exists.');
        return;
      }
      setRoom(snapshot.data() as RoomRecord);
    }, (snapshotError) => setError(snapshotError.message));

    const messageQuery = query(
      collection(db, 'collab_rooms', roomId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(100)
    );
    const stopMessages = onSnapshot(messageQuery, (snapshot) => {
      setMessages(snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as MessageRecord)));
    }, (snapshotError) => setError(snapshotError.message));

    return () => {
      stopRoom();
      stopMessages();
    };
  }, [roomId, user]);

  const isOwner = Boolean(user && room && room.ownerUid === user.uid);
  const memberLabels = useMemo(() => (room?.memberUids || []).map((uid) => ({
    uid,
    label: uid === user?.uid ? 'You' : 'Observer ' + uid.slice(-5),
    role: room?.memberRoles?.[uid] || 'viewer',
  })), [room?.memberUids, room?.memberRoles, user?.uid]);

  const createRoom = async () => {
    if (!user) return;
    setBusy(true);
    setError(null);
    try {
      const roomRef = doc(collection(db, 'collab_rooms'));
      const inviteCode = crypto.randomUUID().replace(/-/g, '').slice(0, 24).toUpperCase();
      const inviteRef = doc(db, 'collab_invites', inviteCode);
      const batch = writeBatch(db);
      batch.set(roomRef, {
        ownerUid: user.uid,
        inviteCode,
        memberUids: [user.uid],
        memberRoles: { [user.uid]: 'owner' },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(inviteRef, {
        roomId: roomRef.id,
        ownerUid: user.uid,
        expiresAt: Timestamp.fromDate(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)),
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      setInviteInput(inviteCode);
      setRoomId(roomRef.id);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Unable to create a collaboration room.');
    } finally {
      setBusy(false);
    }
  };

  const joinRoom = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user) return;
    const code = inviteInput.trim().toUpperCase();
    if (!/^[A-F0-9]{24}$/.test(code)) {
      setError('Enter a valid 24-character room invitation code.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const inviteSnapshot = await getDoc(doc(db, 'collab_invites', code));
      if (!inviteSnapshot.exists()) throw new Error('Invitation not found or expired.');
      const invite = inviteSnapshot.data();
      if (invite.revokedAt instanceof Timestamp) throw new Error('This invitation has been revoked by the room owner.');
      if (!(invite.expiresAt instanceof Timestamp) || invite.expiresAt.toMillis() <= Date.now()) {
        throw new Error('This room invitation has expired.');
      }
      if (typeof invite.roomId !== 'string') throw new Error('This invitation is invalid.');
      await updateDoc(doc(db, 'collab_rooms', invite.roomId), {
        memberUids: arrayUnion(user.uid),
        [`memberRoles.${user.uid}`]: 'viewer',
        updatedAt: serverTimestamp(),
      });
      setRoomId(invite.roomId);
    } catch (joinError) {
      setError(joinError instanceof Error ? joinError.message : 'Unable to join this room.');
    } finally {
      setBusy(false);
    }
  };

  const sendMessage = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user || !roomId || !messageInput.trim() || !['owner', 'editor'].includes(room?.memberRoles?.[user.uid] || 'viewer')) return;
    const message = messageInput.trim().slice(0, 2000);
    setBusy(true);
    setError(null);
    try {
      await addDoc(collection(db, 'collab_rooms', roomId, 'messages'), {
        authorUid: user.uid,
        authorName: user.displayName || 'Observer',
        message,
        createdAt: serverTimestamp(),
      });
      setMessageInput('');
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : 'Unable to send the research note.');
    } finally {
      setBusy(false);
    }
  };

  const revokeInvite = async () => {
    if (!user || !room || !isOwner) return;
    setBusy(true);
    setError(null);
    try {
      await updateDoc(doc(db, 'collab_invites', room.inviteCode), { revokedAt: serverTimestamp() });
    } catch (revokeError) {
      setError(revokeError instanceof Error ? revokeError.message : 'Unable to revoke this invitation.');
    } finally {
      setBusy(false);
    }
  };

  const setMemberRole = async (memberUid: string, role: 'editor' | 'viewer') => {
    if (!user || !room || !isOwner || memberUid === room.ownerUid) return;
    setBusy(true);
    setError(null);
    try {
      await updateDoc(doc(db, 'collab_rooms', roomId!), {
        memberRoles: { ...room.memberRoles, [memberUid]: role },
        updatedAt: serverTimestamp(),
      });
    } catch (roleError) {
      setError(roleError instanceof Error ? roleError.message : 'Unable to update member permissions.');
    } finally {
      setBusy(false);
    }
  };

  const removeMember = async (memberUid: string) => {
    if (!user || !room || !isOwner || memberUid === room.ownerUid) return;
    setBusy(true);
    setError(null);
    try {
      const memberRoles = { ...room.memberRoles };
      delete memberRoles[memberUid];
      await updateDoc(doc(db, 'collab_rooms', roomId!), {
        memberUids: room.memberUids.filter((uid) => uid !== memberUid),
        memberRoles,
        updatedAt: serverTimestamp(),
      });
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : 'Unable to remove this member.');
    } finally {
      setBusy(false);
    }
  };

  const copyInvite = async () => {
    if (!room?.inviteCode) return;
    try {
      await navigator.clipboard.writeText(room.inviteCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('Clipboard access was blocked. Select and copy the invitation code manually.');
    }
  };

  const leaveRoom = () => {
    setRoomId(null);
    setRoom(null);
    setMessages([]);
    setError(null);
  };

  if (authLoading) {
    return <div className="rounded-lg border border-line bg-bg p-5 text-sm text-muted">Checking your sign-in…</div>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl space-y-3 rounded-lg border border-line bg-bg p-5">
        <div className="flex items-center gap-2 text-sm font-bold text-fg"><Users className="h-4 w-4 text-signal" /> Secure research collaboration</div>
        <p className="text-sm text-muted">Sign in with Google to create a private room or join an invited research team. Room notes are shared with room members through Firebase Firestore.</p>
        <button type="button" onClick={signInWithGoogle} className="inline-flex min-h-10 items-center gap-2 rounded bg-signal px-4 py-2 text-xs font-bold text-signal-ink"><LogIn className="h-4 w-4" /> Sign in to collaborate</button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-4 font-mono text-fg">
      <div className="rounded border border-line bg-bg px-3 py-2 text-xs text-muted">
        PRIVATE COLLABORATION · Owner / editor / viewer roles · Invitees join as viewers · Invitation codes expire after 7 days · Maximum 100 recent notes displayed
      </div>

      {!roomId ? (
        <div className="grid gap-4 md:grid-cols-2">
          <section className="space-y-3 rounded-lg border border-line bg-bg p-4">
            <h2 className="flex items-center gap-2 text-sm font-bold"><Plus className="h-4 w-4 text-signal" /> Create a research room</h2>
            <p className="text-xs text-muted">Create a private room and invite collaborators with a one-time-share invitation code.</p>
            <button type="button" disabled={busy} onClick={createRoom} className="min-h-10 rounded bg-signal px-4 py-2 text-xs font-bold text-signal-ink disabled:opacity-50">{busy ? 'Creating…' : 'Create private room'}</button>
          </section>
          <section className="space-y-3 rounded-lg border border-line bg-bg p-4">
            <h2 className="flex items-center gap-2 text-sm font-bold"><LogIn className="h-4 w-4 text-signal" /> Join a research room</h2>
            <form onSubmit={joinRoom} className="space-y-2">
              <label htmlFor="collab-invite" className="block text-xs text-muted">Invitation code</label>
              <input id="collab-invite" value={inviteInput} onChange={(event) => setInviteInput(event.target.value.toUpperCase())} maxLength={24} autoComplete="off" placeholder="Paste 24-character code" className="min-h-10 w-full rounded border border-line bg-surface px-3 text-xs text-fg" />
              <button type="submit" disabled={busy || !inviteInput.trim()} className="min-h-10 rounded border border-line px-4 py-2 text-xs font-bold text-fg disabled:opacity-50">{busy ? 'Joining…' : 'Join room'}</button>
            </form>
          </section>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <section className="space-y-3 rounded-lg border border-line bg-bg p-4">
            <div className="flex items-center gap-2 text-sm font-bold"><Wifi className="h-4 w-4 text-signal" /> Research room</div>
            <p className="text-[11px] text-muted">Room ID: {roomId}</p>
            {room?.inviteCode && (
              <div className="space-y-2 rounded border border-line bg-surface p-3">
                <p className="text-[10px] uppercase text-muted">Invitation code</p>
                <p className="break-all text-xs font-bold tracking-wider">{room.inviteCode}</p>
                <button type="button" onClick={copyInvite} className="inline-flex min-h-9 items-center gap-2 rounded border border-line px-3 text-xs">{copied ? <CheckCircle2 className="h-3.5 w-3.5 text-signal" /> : <Copy className="h-3.5 w-3.5" />}{copied ? 'Copied' : 'Copy invite code'}</button>
                <p className="text-[10px] text-muted">Share privately. This invitation expires seven days after room creation.</p>
                {isOwner && <button type="button" disabled={busy} onClick={revokeInvite} className="min-h-9 rounded border border-red-500/40 px-3 text-xs text-red-300 disabled:opacity-50">Revoke invitation</button>}
              </div>
            )}
            <div className="space-y-2 border-t border-line pt-3">
              <p className="text-xs font-bold">Members ({memberLabels.length})</p>
              {memberLabels.map((member) => (
                <div key={member.uid} className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                  <span>{member.label} · {member.role}</span>
                  {isOwner && member.uid !== room?.ownerUid && <span className="flex items-center gap-2">
                    <button type="button" disabled={busy} onClick={() => setMemberRole(member.uid, member.role === 'editor' ? 'viewer' : 'editor')} className="underline decoration-dotted disabled:opacity-50">Make {member.role === 'editor' ? 'viewer' : 'editor'}</button>
                    <button type="button" disabled={busy} onClick={() => removeMember(member.uid)} className="text-red-300 underline decoration-dotted disabled:opacity-50">Remove</button>
                  </span>}
                </div>
              ))}
            </div>
            {isOwner && <p className="text-[10px] text-muted">You created this room. The owner account controls room lifecycle.</p>}
            <button type="button" onClick={leaveRoom} className="min-h-9 rounded border border-line px-3 text-xs text-muted hover:text-fg">Close room view</button>
          </section>

          <section className="flex min-h-[360px] flex-col justify-between space-y-3 rounded-lg border border-line bg-bg p-4 lg:col-span-2">
            <div>
              <h3 className="mb-3 flex items-center gap-2 border-b border-line pb-2 text-xs font-bold uppercase"><FileText className="h-4 w-4 text-signal" /> Shared research notes</h3>
              <div className="max-h-[360px] space-y-2 overflow-y-auto pr-1">
                {messages.length === 0 && <p className="text-xs text-muted">No notes yet. Add the first research update for your team.</p>}
                {messages.map((item) => (
                  <article key={item.id} className="space-y-1 rounded border border-line/70 bg-surface p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-muted">
                      <span className="font-bold text-signal">{item.authorUid === user.uid ? 'You' : item.authorName || 'Observer'}</span>
                      <time>{item.createdAt?.toDate ? item.createdAt.toDate().toLocaleString() : 'Sending…'}</time>
                    </div>
                    <p className="whitespace-pre-wrap break-words text-xs text-fg">{item.message}</p>
                  </article>
                ))}
              </div>
            </div>
            <form onSubmit={sendMessage} className="flex gap-2 border-t border-line pt-3">
              {(!room?.memberRoles?.[user.uid] || room.memberRoles[user.uid] === 'viewer') && <p className="w-full text-xs text-muted">Viewer access: you can read shared notes but cannot post.</p>}
              {['owner', 'editor'].includes(room?.memberRoles?.[user.uid] || '') && <>
              <input value={messageInput} onChange={(event) => setMessageInput(event.target.value)} maxLength={2000} placeholder="Share a research note with this room…" className="min-h-10 min-w-0 flex-1 rounded border border-line bg-surface px-3 text-xs" />
              <button type="submit" disabled={busy || !messageInput.trim()} aria-label="Send shared note" className="inline-flex min-h-10 items-center gap-2 rounded bg-signal px-3 text-xs font-bold text-signal-ink disabled:opacity-50"><Send className="h-3.5 w-3.5" /> Send</button>
              </>}
            </form>
          </section>
        </div>
      )}

      {error && <p role="alert" className="rounded border border-red-500/30 bg-red-950/20 p-3 text-xs text-red-300">{error}</p>}
    </div>
  );
};
