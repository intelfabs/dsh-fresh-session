/**
 * Start every full page load on the new-session home.
 *
 * DSH remembers which Session the browser was viewing in localStorage under
 * `dsh.sessions.current`, and the Workspace UI restores that Session on load.
 * This Client bundle is a stage-one ("immediately") row, so its top-level code
 * runs before the Workspace UI creates its persisted store. Removing the key
 * there makes that store rehydrate empty, and DSH then opens a blank Session
 * (the new-session hero) instead of the previous conversation.
 *
 * The fallback covers a future DSH release that changes the storage key: it
 * observes the first restored main Session and, when that Session already has
 * content, opens a new blank Session. It runs only when this plugin was part
 * of the page's boot graph, so installing or updating the plugin live does not
 * navigate away from the Session the user is currently viewing.
 */

const FRESH_SESSION_ID = '@local/dsh-fresh-session'
const SESSION_SELECTION_KEY = 'dsh.sessions.current'

/** Whether this script belongs to the page's initial boot (not a live plugin load). */
const AT_BOOT = (() => {
  try {
    const boot = globalThis.__DSH_BOOT__
    // The wire carries `entries`; a parsed boot manifest may expose `plugins`.
    const rows = boot && Array.isArray(boot.entries)
      ? boot.entries
      : boot && Array.isArray(boot.plugins) ? boot.plugins : []
    return rows.some(row => row && row.id === FRESH_SESSION_ID)
  } catch {
    return false
  }
})()

try {
  // Persistence is optional; denied storage must never break the application.
  globalThis.localStorage?.removeItem(SESSION_SELECTION_KEY)
} catch {}

globalThis.__ModuleLoader__.load({
  id: FRESH_SESSION_ID,
  factory() {
    return {
      inject: ['uiWorkspace', 'uiSession', 'sessions', 'workspaces'],
      apply(ctx) {
        if (!AT_BOOT) return
        ctx.effect(() => {
          const currentSource = ctx.uiSession?.adapter?.current
          const sessionList = ctx.sessions?.list
          if (typeof currentSource?.getSnapshot !== 'function'
            || typeof currentSource.subscribe !== 'function'
            || typeof sessionList?.getSnapshot !== 'function'
            || typeof sessionList.subscribe !== 'function') return

          let decided = false
          let stopped = false
          let timer
          let disposeCurrent = () => {}
          let disposeSessions = () => {}

          const stop = () => {
            if (stopped) return
            stopped = true
            disposeCurrent()
            disposeSessions()
            if (typeof document !== 'undefined') {
              document.removeEventListener('pointerdown', onInteract, true)
              document.removeEventListener('keydown', onInteract, true)
            }
            if (timer !== undefined) {
              clearTimeout(timer)
              timer = undefined
            }
          }

          const onInteract = () => { stop() }

          const decide = () => {
            if (decided) return
            const sessionId = currentSource.getSnapshot()?.key
            if (sessionId === undefined) return
            const summary = sessionList.getSnapshot().byId[sessionId]
            if (summary === undefined) return
            decided = true
            stop()
            if (summary.blank === true) return
            if (typeof ctx.uiWorkspace?.startSession !== 'function') return
            try {
              const workspaces = ctx.workspaces.list.getSnapshot().items
              const workspace = workspaces.find(item => item.sessionIds.includes(sessionId))
              ctx.uiWorkspace.startSession(workspace?.workspaceId)
            } catch (error) {
              console.warn('[dsh-fresh-session] could not open a new Session:', error)
            }
          }

          // The old selection never appears when the early clear worked. The
          // listeners only observe the initial restore for the fallback.
          timer = setTimeout(stop, 15000)
          if (typeof document !== 'undefined') {
            // A click or key press means the user is navigating themselves; do
            // not replace their choice with the fallback's fresh Session.
            document.addEventListener('pointerdown', onInteract, true)
            document.addEventListener('keydown', onInteract, true)
          }
          disposeCurrent = currentSource.subscribe(decide)
          disposeSessions = sessionList.subscribe(decide)
          decide()
          return stop
        }, 'fresh-session: open a new Session on each page load')
      },
    }
  },
})
