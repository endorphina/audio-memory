// Schreibt die Meldung in die aktuell sichtbare Statuszeile (Scan- oder Editor-Ansicht).
export function setStatus(text) {
  const editing = !document.getElementById('viewEdit').hidden;
  document.getElementById(editing ? 'editStatus' : 'status').textContent = text;
}
