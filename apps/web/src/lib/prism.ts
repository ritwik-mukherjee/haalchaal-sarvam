/** The line beside the panel's title. It must never call old numbers current. */
export function panelCaption({ simulated, stale, final }: { simulated: boolean; stale: boolean; final: boolean }): string {
  if (stale) return "Earlier turn";
  if (final) return simulated ? "Review of the whole call, simulated" : "Review of the whole call";
  return simulated ? "Simulated numbers" : "Live, updated every turn";
}

export function missingText({ hasNumbers, final }: { hasNumbers: boolean; final: boolean }): string {
  if (final) return `Prism didn't answer when it reviewed the whole call.${hasNumbers ? " The numbers below are from an earlier turn." : ""}`;
  return "Prism didn't answer on this turn, so nothing has been checked. Listen carefully yourself.";
}
