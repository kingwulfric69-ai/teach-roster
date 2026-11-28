import { useQuery, type QueryClient } from "@tanstack/react-query";
import { ApiError, apiGet } from "./api";
import type { Curriculum, Home, Member, Room, Session, UsersResponse } from "./types";

export const useMe = () =>
  useQuery({
    queryKey: ["me"],
    queryFn: () => apiGet<Member>("/me"),
    retry: (count, err) => !(err instanceof ApiError && (err.status === 403 || err.status === 401)) && count < 2,
  });

export const useHome = () => useQuery({ queryKey: ["home"], queryFn: () => apiGet<Home>("/home") });
export const useUsers = () => useQuery({ queryKey: ["users"], queryFn: () => apiGet<UsersResponse>("/users") });
export const useRooms = () => useQuery({ queryKey: ["rooms"], queryFn: () => apiGet<Room[]>("/rooms") });
export const useCurriculum = () =>
  useQuery({ queryKey: ["curriculum"], queryFn: () => apiGet<Curriculum>("/curriculum"), staleTime: Infinity });
export const useSessions = (start: string, end: string) =>
  useQuery({
    queryKey: ["sessions", start, end],
    queryFn: () => apiGet<Session[]>(`/sessions?start=${start}&end=${end}`),
  });

export function invalidateRoster(qc: QueryClient) {
  for (const key of ["sessions", "home", "reports", "certificate"]) qc.invalidateQueries({ queryKey: [key] });
}
