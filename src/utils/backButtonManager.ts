// Centralized Back Button Manager for Mobile Phone Back Button & Browser Gestures
// Ensures pressing the phone back button closes the active modal/drawer/fullscreen
// or navigates back between sections anywhere in the application.

type BackAction = () => boolean | void;

interface StackEntry {
  id: string;
  action: BackAction;
}

const stack: StackEntry[] = [];
let isProgrammaticPop = false;
let programmaticTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Handles the topmost back action from the stack.
 * Returns true if an action was popped and handled, false otherwise.
 */
export function handleTopBackAction(): boolean {
  if (stack.length > 0) {
    const top = stack.pop();
    if (top) {
      try {
        top.action();
        return true;
      } catch (err) {
        console.error('Back button handler error:', err);
      }
    }
  }
  return false;
}

/**
 * Checks whether any modal/drawer back handler is currently active on the stack.
 */
export function hasActiveBackHandlers(): boolean {
  return stack.length > 0;
}

/**
 * Checks if the current popstate event was triggered programmatically to clean up a history entry.
 */
export function consumeProgrammaticPop(): boolean {
  if (isProgrammaticPop) {
    isProgrammaticPop = false;
    if (programmaticTimer) {
      clearTimeout(programmaticTimer);
      programmaticTimer = null;
    }
    return true;
  }
  return false;
}

/**
 * Register a back-button action for an active modal, drawer, or overlay.
 * Pushes a history state so the phone's hardware back button emits a popstate
 * and invokes this action before falling back to view navigation.
 * Returns an unregister function to call when the modal closes via UI.
 */
export function registerBackHandler(action: BackAction): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const id = `back-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  stack.push({ id, action });

  try {
    window.history.pushState({ appModalId: id, appModalLevel: stack.length }, '');
  } catch {
    // Ignore sandboxed history restrictions
  }

  let unregistered = false;
  return () => {
    if (unregistered) return;
    unregistered = true;
    const idx = stack.findIndex((entry) => entry.id === id);
    if (idx !== -1) {
      stack.splice(idx, 1);
      // Consume the extra history state we pushed without re-triggering handlers
      isProgrammaticPop = true;
      try {
        window.history.back();
      } catch {
        isProgrammaticPop = false;
      }
      if (programmaticTimer) clearTimeout(programmaticTimer);
      programmaticTimer = setTimeout(() => {
        isProgrammaticPop = false;
      }, 200);
    }
  };
}
