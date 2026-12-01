# Phoenix VNNOX Batch Playlists

A Chrome extension for the Phoenix crew using the English US VNNOX AD workspace. Choose multiple files to upload them and create a separate, verified single-item playlist for each one. The naming options let you rename individual files or add a suffix to the whole batch.

## Download and install

1. Open the [latest release](https://github.com/phoenixproav/phoenix-vnnox/releases/latest) and download the attached Phoenix VNNOX extension ZIP under **Assets**.
2. Extract the **Phoenix-VNNOX** folder to a permanent location on your computer.
3. In Chrome, open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and choose the folder containing `manifest.json`.
4. Sign in to your US VNNOX AD account and click the Phoenix extension icon to open the batch panel. [Batch instructions](Phoenix-VNNOX/README.txt)

## Update an existing installation

Finish any running batch. Download the latest release and replace the contents of your installed **Phoenix-VNNOX** folder with the new files, keeping the same folder path. Open `chrome://extensions`, click **Reload** on **Phoenix VNNOX Batch Playlists**, and open a fresh batch panel from the toolbar icon.

## Publish the next version

Update the version in `Phoenix-VNNOX/manifest.json` and commit the tested source files. In GitHub Releases, create a release for that commit with a matching tag such as `v1.2.1`. Build the extension ZIP from that same commit, attach it under **Assets**, and publish it as the latest release. Share the same latest-release link with crew who have repository access.

For example, from a local checkout with the release tag available, run

```sh
git archive --format=zip --output=Phoenix-VNNOX-Batch-Playlists-v1.2.1.zip v1.2.1 Phoenix-VNNOX
```
