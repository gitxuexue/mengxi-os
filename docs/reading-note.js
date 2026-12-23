// Keep historical narratives separate from optional present-day context.
const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );

export function readingNote(reading, language) {
  const note = reading?.modernNote;
  if (typeof note !== "string" || !note.trim()) return "";
  const title = language === "en" ? "A note from today" : "今人旁注";
  return '<details class="reading-note"><summary>' + title +
    '</summary><p>' + escapeHtml(note.trim()) + '</p></details>';
}
