/**
 * brain-app bridge client — talks to the brain host shell via postMessage.
 *
 * Recall is a deterministic rules engine, so it needs no llm.complete. The one
 * bridge it uses is memory.write: "Im Brain sichern" appends a recall record
 * into the brain's episodic layer so the practice brain keeps an audit-friendly
 * log of scheduled recalls. The host shell (ui/pages/apps/[id].js) holds the
 * credentials and gates on the manifest's memory.write permission + an append
 * layer in requires_layers.
 *
 * Contract (brain-app/v1, memory.write intent):
 *   iframe -> host:  { type:'memory.write', request_id, payload:{ layer, content, source, metadata } }
 *   host -> iframe:  { type:'reply', request_id, ok, result?, error? }
 */

export interface MemoryWriteResult {
  id?: string;
  doc_name?: string;
}

const MEMORY_TIMEOUT_MS = 30_000;

let counter = 0;
function nextRequestId(): string {
  counter += 1;
  return `recall-${Date.now()}-${counter}`;
}

/** True when the app runs embedded inside a brain (not standalone dev/preview). */
export function inBrain(): boolean {
  return typeof window !== "undefined" && window.parent !== window;
}

/**
 * Ask the host brain to append `content` into a memory layer. Rejects with an
 * Error whose message is the bridge error code (not_in_brain | permission_denied
 * | missing_layer | layer_not_declared | memory_append_failed
 * | memory_append_network_error | memory_write_timeout).
 */
export function memoryWrite(
  content: string,
  layer: "episodic" | "semantic" | "procedural" = "episodic",
  metadata: Record<string, unknown> = {}
): Promise<MemoryWriteResult> {
  return new Promise((resolve, reject) => {
    if (!inBrain()) {
      reject(new Error("not_in_brain"));
      return;
    }

    const request_id = nextRequestId();
    let settled = false;

    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      window.removeEventListener("message", onReply);
      fn();
    };

    const timer = setTimeout(
      () => finish(() => reject(new Error("memory_write_timeout"))),
      MEMORY_TIMEOUT_MS
    );

    function onReply(event: MessageEvent) {
      const msg = event.data;
      if (!msg || typeof msg !== "object") return;
      if (msg.type !== "reply" || msg.request_id !== request_id) return;
      finish(() => {
        if (msg.ok) {
          const r = msg.result || {};
          resolve({ id: r.id, doc_name: r.doc_name });
        } else {
          const code = (msg.error && msg.error.code) || "memory_append_failed";
          reject(new Error(String(code)));
        }
      });
    }

    window.addEventListener("message", onReply);
    window.parent.postMessage(
      {
        type: "memory.write",
        request_id,
        payload: { layer, content, source: "hbar-health-recall", metadata },
      },
      "*"
    );
  });
}
