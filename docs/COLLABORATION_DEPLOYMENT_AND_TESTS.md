# AetherOS collaboration deployment and test guide

## What the branch implements

- Firebase Authentication is required before creating or joining a room.
- A room owner creates a Firestore room and a random 24-character hexadecimal invitation code in one batch.
- Invitation documents are retrievable by exact document ID only, expire after seven days, and cannot be listed.
- Joining adds only the signed-in user's Firebase UID to the room member list.
- Room messages are visible only to current room members; users can create messages only with their own UID as author.
- Messages are append-only and limited to 2,000 characters.
- The UI subscribes to room and message changes with Firestore realtime listeners.

## Important deployment gate

The updated `firestore.rules` file is in the GitHub working branch only. It is not automatically active in the Firebase project. Do not advertise remote collaboration as live until these rules are deployed to the correct Firebase project and the emulator tests below pass.

## Deploy rules after reviewing the target Firebase project

1. Confirm the Firebase project ID from the existing app configuration and confirm it is the intended AetherOS project.
2. Review the complete `firestore.rules` file in this branch.
3. Deploy only Firestore rules (not hosting, functions, or database migrations) using the Firebase CLI authenticated to the confirmed project:
   `firebase deploy --only firestore:rules --project YOUR_CONFIRMED_PROJECT_ID`
4. Verify the deployed rules version in Firebase Console.

Do not run this command until the project ID and deployment authority have been confirmed.

## Required two-user emulator checks

- Anonymous user cannot create or read rooms.
- Signed-in user A can create a room and invite.
- Signed-in user B can fetch a valid invite by exact code and join.
- User B cannot join with an expired or invented invite.
- User A and B can read room messages in realtime.
- User C, who is not a member, cannot read room or message documents.
- User B cannot write a message with user A's UID as author.
- Members cannot edit or delete existing messages.
- A non-owner cannot delete the room or alter room ownership.
- Expired invite codes cannot be used to join.

## Current limitations

Presence/online status, role management, file attachments, room deletion cleanup, and message editing are not implemented. The UI's member list is based on authenticated UIDs, not verified institution identities. No NASA or STScI account integration is implied.


## Room roles and membership controls

- Owners retain the immutable `owner` role and can grant or revoke `editor` rights, demote members to `viewer`, and remove non-owner members.
- Invitees join with `viewer` access by default. Viewers can read room notes but cannot create messages. Owners and editors can post notes.
- Firestore rules enforce the role and membership model; client controls are not treated as a security boundary.
- Emulator coverage checks viewer denial, owner promotion/demotion, editor posting, owner-only member removal, and denial of role escalation by members.
- These rules are source changes only and have not been deployed to Firebase.
