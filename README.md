# Fresh session on load

Opens the DSH web UI on a blank new-session home every time the page is fully
loaded, instead of restoring the conversation that was last viewed.

## Install

Clone this repository onto the machine running DSH, then use **Plugins → Add
plugin** to install the repository directory as a local plugin. Enable
**Fresh session on load** and reload the web UI.

The plugin is written for the DSH web profile and has no version gate, so it is
not rejected by newer DSH releases. It is a client-side plugin only; it does
not need any extra package dependency or a DSH restart.

## What it changes

DSH stores the browser's currently viewed session in `localStorage` under
`dsh.sessions.current`. On load, this plugin removes that one entry before the
Workspace UI reads it, so the UI starts with no saved selection and opens a
blank session (the new-session hero) instead. Session history and files are not
modified; all earlier sessions remain in the sidebar.

A fallback watches the first restored session and opens a new blank session if
an older, non-empty session was still restored (for example after a future DSH
change to the storage key).

## Scope and limitations

- Applies to every full page load or refresh of the web UI in this profile.
- A refresh counts as a new load; switching sessions without refreshing is not
  affected.
- Does not stop a session that is already running in the background.
- Does not remove or archive conversations.
- Live enabling/updating of the plugin does not navigate away from the current
  page; the next page load is the first affected load.
- Disable **Fresh session on load** in the Plugins page and reload the page to
  restore DSH's normal remember-last-session behavior.
