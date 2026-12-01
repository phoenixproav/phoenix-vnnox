Phoenix VNNOX Batch Playlists
Chrome extension for the English VNNOX AD workspace at us.vnnox.com.

Install once
Extract the ZIP into a permanent folder. Open chrome://extensions, turn on
Developer mode, click Load unpacked, and select the folder containing
manifest.json. Keep that folder in place. Pin the extension if convenient.

Run a batch
1. Sign in to your US VNNOX AD account.
2. Click Phoenix VNNOX Batch Playlists in the Chrome extensions menu.
3. In the new VNNOX tab, click Choose files and select your images, videos
   or supported documents together.
4. Open Naming options to edit an individual name or enter a suffix for
   every selected file. Enter the suffix exactly as it should appear,
   including any separator. The preview shows the VNNOX names as you type.
   For example, Sponsor.v2.png with suffix _Day2 uploads as Sponsor.v2_Day2.png
   and creates the playlist Sponsor.v2_Day2. Custom names apply to new uploads.
5. Review the filenames, click Create playlists, and keep the tab open.
   The extension uses VNNOX's own upload form, default workgroup and
   playback settings. Existing approval rules still apply.
6. The Verified status means that the playlist was reopened and contained
   exactly one saved item with the expected media ID and filename.

Example: Sponsor.v2.png becomes a single-item playlist called Sponsor.v2.
Files are processed in sequence. Stop after this file finishes the current
pair before pausing. The Create playlists button continues the remaining queue.
The batch leaves two seconds between files. It also waits for VNNOX screens
to settle and for confirmation buttons to stay ready for a full second.

Click Minimise in the panel header to reduce it to the Phoenix bird in the
bottom-right corner. You can use VNNOX while the batch continues in this tab.
Click the bird to reopen the panel and check progress.

Existing names and interrupted batches
The extension skips names already in use unless it recorded the matching
VNNOX IDs for this file on a prior run. It checks the current playlist and
media lists on each run. If a previously created record was deleted or
renamed and the target name is available again, it can create a replacement.
A unique name conflict shows the existing record's name and VNNOX ID.
Two selected filenames that produce
the same playlist name are both skipped. A skipped item has a reason beside it.
For recovery, review the indicated file in VNNOX, reload the batch tab, and
reselect the original files. The extension records confirmed IDs locally in
this Chrome profile. After an interrupted upload, select the same local file
and enter the same name and suffix to resume that version.
If the exact filename is missing, the extension rechecks Media for 90 seconds
to allow for delayed uploads, then retries once using the chosen media name.
If it finds one exact match, it asks whether to use that VNNOX media ID.
Cancel skips that file. Multiple matches are flagged for review.
