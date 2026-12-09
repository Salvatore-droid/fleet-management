import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { CheckCircle2, CircleAlert } from "lucide-react";

type Kind = "success" | "error";
const ToastContext = createContext<(message: string, kind?: Kind) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [t, setT] = useState<{ msg: string; kind: Kind } | null>(null);
  const timer = useRef<number>();
  const show = useCallback((msg: string, kind: Kind = "success") => {
    setT({ msg, kind });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setT(null), kind === "error" ? 6000 : 3200);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      {t && <div className={`toast ${t.kind}`} role={t.kind === "error" ? "alert" : "status"}>{t.kind === "error" ? <CircleAlert size={18} /> : <CheckCircle2 size={18} />}{t.msg}</div>}
    </ToastContext.Provider>
  );
}
export const useToast = () => useContext(ToastContext);
