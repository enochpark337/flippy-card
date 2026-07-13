// lib/googleApi.ts
import { GoogleSignin } from "@react-native-google-signin/google-signin";

let tokenPromise: Promise<string> | null = null;

async function getAccessToken(): Promise<string> {
  // 이미 토큰 요청이 진행 중이면 그걸 재사용 (중복 호출 방지)
  if (!tokenPromise) {
    tokenPromise = GoogleSignin.getTokens()
      .then((t) => t.accessToken)
      .finally(() => { tokenPromise = null; });
  }
  return tokenPromise;
}

// 호출 때마다 신선한 access token을 받아 Authorization 헤더에 붙임.
export async function gapi(url: string, options: RequestInit = {}): Promise<any> {
const accessToken = await getAccessToken();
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