# Book access deployment

The public files in `data/` are a 20-entry-per-unit preview (160 cards).
Full vocabulary is not committed to GitHub; the book owner imports the private
JSON export from the owner-only `book-admin.html` page.

1. Publish the updated `firestore.rules` in the existing Firebase project, after reviewing
   and testing the rules. They add `bookAccess/{uid}` and `bookContent/unit-1..8`
   without changing placement results or profiles. The existing trusted owner in
   `placementConfig/owner` can grant access. No customer can grant access to themselves.
2. Sign into the book admin page using the verified owner Google account. Select
   the private vocabulary JSON export (version 1), then import. This performs an
   atomic batch of eight documents.
3. Verify purchase independently; obtain the buyer's UID from the learning page
   and grant access. The buyer must sign in with the same Google account.
4. Revocation prevents future server reads. As with all authorized web content,
   it cannot prevent a buyer from recording material they already received.
5. The previous public dataset may remain accessible through Git history or old
   caches. Newly extracted material is not committed.

Purchases: customers contact the owner via WhatsApp or email. The owner verifies
the purchase independently and grants access manually; no online checkout or
payment processor is configured.
