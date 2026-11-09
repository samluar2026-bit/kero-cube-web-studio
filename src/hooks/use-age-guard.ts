import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { AGE_STORAGE_KEY } from "@/lib/age-gate";

/** Sends visitors without an accepted age back to the welcome screen. */
export function useAgeGuard() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<"junior" | "adult" | null>(null);

  useEffect(() => {
    const stored = sessionStorage.getItem(AGE_STORAGE_KEY);
    if (stored !== "junior" && stored !== "adult") {
      navigate({ to: "/", replace: true });
      return;
    }
    setStatus(stored);
  }, [navigate]);

  return status;
}
