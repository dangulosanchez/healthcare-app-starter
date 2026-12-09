import type { ApiMutation } from "@health/services";
import { useSession } from "./session";

export function useApiMutation() {
  const { api } = useSession();
  return <T>(endpoint: ApiMutation<T>) => api<T>(endpoint.path, {
    method: endpoint.method,
    body: JSON.stringify(endpoint.body),
  });
}
