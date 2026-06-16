// lib/googleApi.ts
import { GoogleSignin } from "@react-native-google-signin/google-signin";

// 호출 때마다 신선한 access token을 받아 Authorization 헤더에 붙임.
export async function gapi(url: string, options: RequestInit = {}): Promise<any> {
  const { accessToken } = await GoogleSignin.getTokens();
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  if (!res.ok) {
    throw new Error(`Google API ${res.status}: ${data?.error?.message || "요청 실패"}`);
  }
  return data;
}