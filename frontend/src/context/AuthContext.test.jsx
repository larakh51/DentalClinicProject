import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import api from "../services/api";
import { AuthProvider, useAuth } from "./AuthContext";

vi.mock("../services/api", () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it("keeps the doctor logged in when an earlier session check finishes", async () => {
  let finishAccountCheck;
  api.get.mockReturnValue(
    new Promise((resolve) => {
      finishAccountCheck = resolve;
    }),
  );
  const doctor = { id: "d1", role: "doctor" };
  api.post.mockResolvedValue({ data: { user: doctor } });

  const { result } = renderHook(useAuth, { wrapper: AuthProvider });

  await act(async () => {
    await result.current.login({ email: "doctor@example.invalid" });
  });
  expect(result.current.user).toEqual(doctor);

  await act(async () => {
    finishAccountCheck({ data: { user: { id: "p1", role: "patient" } } });
  });
  expect(result.current.user).toEqual(doctor);
  expect(result.current.loading).toBe(false);

  api.get.mockRejectedValueOnce({ response: { status: 500 } });
  await act(async () => {
    await result.current.checkAuth();
  });
  expect(result.current.user).toEqual(doctor);

  api.get.mockRejectedValueOnce({ response: { status: 401 } });
  await act(async () => {
    await result.current.checkAuth();
  });
  expect(result.current.user).toBeNull();
});
