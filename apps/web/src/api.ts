import type {
  Ask, CallbackRequest, CallPage, FamilyCalls, FamilyMessage, LiveCall,
  CallEnd, CallStart, Dashboard, DoctorData, Medicine, Memory, Parent, PhoneState, PrescriptionResult, Status, StoredAlert, Trends, TurnResult,
} from "@haalchaal/server/types";
import type { LanguageId } from "@haalchaal/sarvam/languages";
import type { ScannedMedicine, Speech, Telemetry } from "@haalchaal/sarvam/types";
import { QueryClient, useQuery } from "@tanstack/react-query";

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly retryable: boolean, readonly code?: "busy") { super(message); }
}

/** For short requests only. Turns, scans and write-ups may take a minute, and the server already bounds them. */
const SHORT_MS = 30_000;

async function request<T>(method: string, path: string, body?: unknown, timeoutMs = method === "GET" ? SHORT_MS : 0): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      ...(timeoutMs ? { signal: AbortSignal.timeout(timeoutMs) } : {}),
      ...(body instanceof FormData ? { body } : body === undefined ? {} : { body: JSON.stringify(body), headers: { "content-type": "application/json" } }),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") throw new ApiError("The HaalChaal server is taking too long. Try again.", 0, true);
    throw new ApiError("Can't reach the HaalChaal server. Check that it is running.", 0, true);
  }
  const data = await response.json().catch(() => null) as (T & { error?: { message: string; retryable: boolean; code?: "busy" } }) | null;
  if (!response.ok || data === null) {
    throw new ApiError(data?.error?.message ?? "Can't reach the HaalChaal server. Check that it is running.", response.status, data?.error?.retryable ?? true, data?.error?.code);
  }
  return data;
}

export interface ScenarioInfo { id: string; parentId: string; title: string; description: string; language: LanguageId; languageLabel: string; lines: number }
export type ConfirmMedicine = Omit<ScannedMedicine, "confidence"> & { critical: boolean };
export type ParentInput = Omit<Parent, "id" | "contacts"> & { contacts: { name: string; relation: string; phone: string }[] };
export type MedicineInput = Pick<Medicine, "name" | "dosage" | "purpose" | "slots" | "food" | "critical"> & { aliases?: string[] };

export const api = {
  status: () => request<Status>("GET", "/status"),
  parents: () => request<Parent[]>("GET", "/parents"),
  dashboard: (id: string) => request<Dashboard>("GET", `/parents/${id}/dashboard`),
  trends: (id: string) => request<Trends>("GET", `/parents/${id}/trends?days=14`),
  alerts: (id: string) => request<StoredAlert[]>("GET", `/parents/${id}/alerts`),
  memories: (id: string) => request<Memory[]>("GET", `/parents/${id}/memories`),
  medicines: (id: string) => request<Medicine[]>("GET", `/parents/${id}/medicines`),
  scenarios: () => request<ScenarioInfo[]>("GET", "/scenarios"),
  call: (id: string) => request<CallPage>("GET", `/calls/${id}`),
  startCall: (parentId: string, scenarioId: string | null) => request<CallStart>("POST", "/calls", { parentId, scenarioId }, SHORT_MS),
  turn: (callId: string, input: { text: string } | { scenarioLine: number } | FormData) => request<TurnResult>("POST", `/calls/${callId}/turns`, input),
  endCall: (callId: string) => request<CallEnd>("POST", `/calls/${callId}/end`),
  saveParent: (id: string, input: ParentInput) => request<Parent>("PUT", `/parents/${id}`, input),
  doctor: (id: string) => request<DoctorData>("GET", `/parents/${id}/doctor`),
  addMedicine: (parentId: string, input: MedicineInput) => request<Medicine>("POST", `/parents/${parentId}/medicines`, input),
  editMedicine: (id: string, input: Partial<MedicineInput>) => request<Medicine>("PATCH", `/medicines/${id}`, input),
  removeMedicine: (id: string) => request("DELETE", `/medicines/${id}`),
  resolveAlert: (id: string, resolution: "reviewed" | "called") => request<StoredAlert>("POST", `/alerts/${id}/resolve`, { resolution }),
  scan: (parentId: string, input: { sampleId: string } | FormData) => request<PrescriptionResult>("POST", `/parents/${parentId}/prescriptions/scan`, input),
  confirmScan: (id: string, medicines: ConfirmMedicine[]) => request<{ added: Medicine[]; updated: Medicine[] }>("POST", `/prescriptions/${id}/confirm`, { medicines }),
  memorySpeech: (id: string) => request<{ audio: Speech; telemetry: Telemetry }>("POST", `/memories/${id}/speech`),
  translateMemory: (id: string, target: string) => request<{ text: string; telemetry: Telemetry | null }>("POST", `/memories/${id}/translate`, { target }),
  reset: () => request("POST", "/reset"),
  phone: (id: string) => request<PhoneState>("GET", `/parents/${id}/phone`),
  ringPhone: (id: string) => request<PhoneState>("POST", `/parents/${id}/phone`, undefined, SHORT_MS),
  hangUpPhone: (id: string) => request<PhoneState>("DELETE", `/parents/${id}/phone`),
  askForCall: (id: string, input: { name: string; phone: string }) => request<{ asked: true }>("POST", `/parents/${id}/callbacks`, input, SHORT_MS),
  callbacks: (id: string) => request<CallbackRequest[]>("GET", `/parents/${id}/callbacks`),
  ringCallback: (id: string, callback: string) => request<PhoneState>("POST", `/parents/${id}/callbacks/${callback}/ring`, undefined, SHORT_MS),
  dropCallback: (id: string, callback: string) => request("DELETE", `/parents/${id}/callbacks/${callback}`),
  live: (id: string) => request<LiveCall>("GET", `/parents/${id}/live`),
  logFamilyCall: (id: string) => request<FamilyCalls>("POST", `/parents/${id}/family-calls`, {}),
  undoFamilyCall: (id: string) => request<FamilyCalls>("DELETE", `/parents/${id}/family-calls`),
  askDone: (id: string) => request<Ask>("POST", `/asks/${id}/done`),
  reopenAlert: (id: string) => request<StoredAlert>("POST", `/alerts/${id}/reopen`),
  sendMessage: (parentId: string, input: { from: string; text: string }) => request<FamilyMessage>("POST", `/parents/${parentId}/messages`, input),
  removeMessage: (parentId: string, id: string) => request("DELETE", `/parents/${parentId}/messages/${id}`),
  messagePresets: (parentId: string) => request<{ from: string; text: string; spoken: string }[]>("GET", `/parents/${parentId}/messages/presets`),
  deleteRecordings: (parentId: string) => request<{ deleted: number }>("DELETE", `/parents/${parentId}/recordings`),
  /** Speaks one of the parent's current openers or messages. */
  speech: (parentId: string, text: string) => request<{ audio: Speech; telemetry: Telemetry }>("POST", "/speech", { parentId, text }),
};

export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 15_000, retry: (count, error) => count < 1 && error instanceof ApiError && error.retryable } },
});

/** Alerts arrive by event (Shell). This is the fallback for when that connection is down. */
const REFRESH_MS = 10_000;

/** Everything about a parent sits under one key, so any change refreshes every screen. */
export const refreshAll = () => queryClient.invalidateQueries();
// The tour shows the dashboard in a frame, and tells it when a call has been written up.
window.addEventListener("haalchaal:refresh", () => void refreshAll());

export const useStatus = () => useQuery({ queryKey: ["status"], queryFn: api.status, staleTime: Infinity });
export const useParents = () => useQuery({ queryKey: ["parents"], queryFn: api.parents });
export const useDashboard = (id: string) => useQuery({ queryKey: ["parent", id, "dashboard"], queryFn: () => api.dashboard(id), refetchInterval: REFRESH_MS });
export const useTrends = (id: string) => useQuery({ queryKey: ["parent", id, "trends"], queryFn: () => api.trends(id) });
export const useAlerts = (id: string) => useQuery({ queryKey: ["parent", id, "alerts"], queryFn: () => api.alerts(id), refetchInterval: REFRESH_MS });
export const useMemories = (id: string) => useQuery({ queryKey: ["parent", id, "memories"], queryFn: () => api.memories(id) });
export const useMedicines = (id: string) => useQuery({ queryKey: ["parent", id, "medicines"], queryFn: () => api.medicines(id) });
export const useDoctor = (id: string) => useQuery({ queryKey: ["parent", id, "doctor"], queryFn: () => api.doctor(id) });
export const useCallPage = (parentId: string, id: string) => useQuery({ queryKey: ["parent", parentId, "call", id], queryFn: () => api.call(id) });
export const usePresets = (id: string) => useQuery({ queryKey: ["parent", id, "presets"], queryFn: () => api.messagePresets(id) });
export const useScenarios = () => useQuery({ queryKey: ["scenarios"], queryFn: api.scenarios, staleTime: Infinity });
/** The call in progress, for a dashboard that is open while the parent talks. */
export const useLive = (id: string) => useQuery({ queryKey: ["parent", id, "live"], queryFn: () => api.live(id), refetchInterval: 2_000 });
/** A check-in on the parent's own phone. Asked often only while one is going on. */
export const usePhone = (id: string) => useQuery({
  queryKey: ["parent", id, "phone"], queryFn: () => api.phone(id),
  refetchInterval: ({ state }) => (state.data && ["ringing", "talking", "writing"].includes(state.data.stage) ? 1_000 : 10_000),
});
