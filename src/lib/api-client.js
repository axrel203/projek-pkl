"use client";

import { getToken, getRole } from "./client-auth";

export async function apiFetch(path, options = {}) {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL || "";
  const token = getToken();
  const headers = new Headers(options.headers || {});
  headers.set("Content-Type", "application/json");
  const role = getRole();
  if (role) headers.set("x-role", role);
  if (token) headers.set("Authorization", `Bearer ${token}`); // ← Ubah ke backtick

  const res = await fetch(`${baseUrl}${path}`, { // ← Ubah ke backtick
    ...options,
    headers,
  });
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }
  if (!res.ok) {
    const message =
      data?.error ||
      data?.message ||
      `Request failed: ${res.status}`; // ← Ubah ke backtick
    const err = new Error(message);
    err.status = res.status;
    err.payload = data;
    throw err;
  }
  return data;
}