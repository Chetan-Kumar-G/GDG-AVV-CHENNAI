// React clears a form after its action runs, back to what it showed when it first loaded. On an
// edit form that makes saved choices (dropdowns, tick boxes) look undone, and saving again would
// really undo them. Put this on such a form's onReset to leave it as the person set it.
export const keepValues = (e: { preventDefault: () => void }) => e.preventDefault();
