import { after, before, test } from 'node:test';
import { readFileSync } from 'node:fs';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  addDoc, arrayUnion, collection, doc, getDoc, getDocs, query,
  serverTimestamp, setDoc, updateDoc, Timestamp, writeBatch,
} from 'firebase/firestore';

let testEnv: RulesTestEnvironment;

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'demo-aetheros-jwst',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

after(async () => {
  await testEnv.cleanup();
});

test('owner creates a bound room and invite; invited user joins; outsiders remain isolated', async () => {
  const ownerDb = testEnv.authenticatedContext('owner').firestore();
  const roomId = 'room-one';
  const inviteCode = '0123456789ABCDEF01234567';
  const roomRef = doc(ownerDb, 'collab_rooms', roomId);
  const inviteRef = doc(ownerDb, 'collab_invites', inviteCode);
  const batch = writeBatch(ownerDb);
  batch.set(roomRef, {
    ownerUid: 'owner', inviteCode, memberUids: ['owner'], memberRoles: { owner: 'owner' },
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  batch.set(inviteRef, {
    roomId, ownerUid: 'owner',
    expiresAt: Timestamp.fromMillis(Date.now() + 24 * 60 * 60 * 1000),
    createdAt: serverTimestamp(),
  });
  await assertSucceeds(batch.commit());

  const guestDb = testEnv.authenticatedContext('guest').firestore();
  await assertSucceeds(getDoc(doc(guestDb, 'collab_invites', inviteCode)));
  await assertSucceeds(updateDoc(doc(guestDb, 'collab_rooms', roomId), {
    memberUids: arrayUnion('guest'), memberRoles: { owner: 'owner', guest: 'viewer' }, updatedAt: serverTimestamp(),
  }));
  await assertFails(addDoc(collection(guestDb, 'collab_rooms', roomId, 'messages'), {
    authorUid: 'guest', authorName: 'Guest Observer',
    message: 'Viewer should not post.', createdAt: serverTimestamp(),
  }));
  await assertSucceeds(updateDoc(doc(ownerDb, 'collab_rooms', roomId), {
    memberRoles: { owner: 'owner', guest: 'editor' }, updatedAt: serverTimestamp(),
  }));
  const messageRef = await assertSucceeds(addDoc(collection(guestDb, 'collab_rooms', roomId, 'messages'), {
    authorUid: 'guest', authorName: 'Guest Observer',
    message: 'Verified public observation metadata.', createdAt: serverTimestamp(),
  }));
  await assertSucceeds(getDoc(messageRef));
  await assertSucceeds(updateDoc(doc(ownerDb, 'collab_rooms', roomId), {
    memberRoles: { owner: 'owner', guest: 'viewer' }, updatedAt: serverTimestamp(),
  }));
  await assertFails(addDoc(collection(guestDb, 'collab_rooms', roomId, 'messages'), {
    authorUid: 'guest', authorName: 'Guest Observer',
    message: 'Demoted viewer should not post.', createdAt: serverTimestamp(),
  }));
  await assertSucceeds(updateDoc(doc(ownerDb, 'collab_rooms', roomId), {
    memberUids: ['owner'], memberRoles: { owner: 'owner' }, updatedAt: serverTimestamp(),
  }));
  await assertFails(getDoc(doc(guestDb, 'collab_rooms', roomId)));

  const outsiderDb = testEnv.authenticatedContext('outsider').firestore();
  await assertFails(getDoc(doc(outsiderDb, 'collab_rooms', roomId)));
  await assertFails(getDocs(query(collection(outsiderDb, 'collab_rooms', roomId, 'messages'))));
  await assertFails(addDoc(collection(outsiderDb, 'collab_rooms', roomId, 'messages'), {
    authorUid: 'outsider', authorName: 'Outsider',
    message: 'Should be rejected', createdAt: serverTimestamp(),
  }));
});

test('existing members cannot add another identity or transfer room ownership', async () => {
  const ownerDb = testEnv.authenticatedContext('owner-two').firestore();
  const roomId = 'room-two';
  const inviteCode = 'ABCDEF0123456789ABCDEF01';
  const batch = writeBatch(ownerDb);
  batch.set(doc(ownerDb, 'collab_rooms', roomId), {
    ownerUid: 'owner-two', inviteCode, memberUids: ['owner-two'], memberRoles: { 'owner-two': 'owner' },
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  batch.set(doc(ownerDb, 'collab_invites', inviteCode), {
    roomId, ownerUid: 'owner-two',
    expiresAt: Timestamp.fromMillis(Date.now() + 24 * 60 * 60 * 1000),
    createdAt: serverTimestamp(),
  });
  await assertSucceeds(batch.commit());

  const guestDb = testEnv.authenticatedContext('guest-two').firestore();
  await assertSucceeds(updateDoc(doc(guestDb, 'collab_rooms', roomId), {
    memberUids: arrayUnion('guest-two'), memberRoles: { 'owner-two': 'owner', 'guest-two': 'viewer' }, updatedAt: serverTimestamp(),
  }));
  await assertFails(updateDoc(doc(guestDb, 'collab_rooms', roomId), {
    memberUids: arrayUnion('another-user'), memberRoles: { 'owner-two': 'owner', 'guest-two': 'viewer', 'another-user': 'editor' }, updatedAt: serverTimestamp(),
  }));
  await assertFails(updateDoc(doc(guestDb, 'collab_rooms', roomId), {
    memberRoles: { 'owner-two': 'owner', 'guest-two': 'editor' }, updatedAt: serverTimestamp(),
  }));
  await assertFails(updateDoc(doc(guestDb, 'collab_rooms', roomId), {
    ownerUid: 'guest-two', updatedAt: serverTimestamp(),
  }));
});


test('only the room owner can revoke an invitation and revoked codes cannot be used', async () => {
  const ownerDb = testEnv.authenticatedContext('invite-owner').firestore();
  const roomId = 'revocable-room';
  const inviteCode = 'FEDCBA9876543210FEDCBA98';
  const batch = writeBatch(ownerDb);
  batch.set(doc(ownerDb, 'collab_rooms', roomId), {
    ownerUid: 'invite-owner', inviteCode, memberUids: ['invite-owner'], memberRoles: { 'invite-owner': 'owner' },
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  batch.set(doc(ownerDb, 'collab_invites', inviteCode), {
    roomId, ownerUid: 'invite-owner',
    expiresAt: Timestamp.fromMillis(Date.now() + 24 * 60 * 60 * 1000),
    createdAt: serverTimestamp(),
  });
  await assertSucceeds(batch.commit());

  const guestDb = testEnv.authenticatedContext('invite-guest').firestore();
  await assertFails(updateDoc(doc(guestDb, 'collab_invites', inviteCode), { revokedAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(doc(ownerDb, 'collab_invites', inviteCode), { revokedAt: serverTimestamp() }));
  await assertFails(getDoc(doc(guestDb, 'collab_invites', inviteCode)));
  await assertFails(updateDoc(doc(guestDb, 'collab_rooms', roomId), {
    memberUids: arrayUnion('invite-guest'), updatedAt: serverTimestamp(),
  }));
});

test('mission logs are readable and writable only by their immutable owner UID', async () => {
  const aliceDb = testEnv.authenticatedContext('alice').firestore();
  const bobDb = testEnv.authenticatedContext('bob').firestore();
  const logRef = doc(aliceDb, 'mission_logs', 'alice-log');
  await assertSucceeds(setDoc(logRef, { userId: 'alice', targetName: 'M31', notes: 'Private note' }));
  await assertSucceeds(getDoc(logRef));
  await assertFails(getDoc(doc(bobDb, 'mission_logs', 'alice-log')));
  await assertFails(updateDoc(doc(bobDb, 'mission_logs', 'alice-log'), { notes: 'Attempted overwrite' }));
  await assertFails(updateDoc(logRef, { userId: 'bob' }));
});

test('invitation collection cannot be listed and malformed room codes are rejected', async () => {
  const ownerDb = testEnv.authenticatedContext('owner-three').firestore();
  await assertFails(getDocs(collection(ownerDb, 'collab_invites')));
  await assertFails(setDoc(doc(ownerDb, 'collab_rooms', 'invalid-room'), {
    ownerUid: 'owner-three', inviteCode: 'not-a-valid-code',
    memberUids: ['owner-three'], memberRoles: { 'owner-three': 'owner' }, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }));
});
