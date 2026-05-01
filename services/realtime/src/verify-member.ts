/**
 * 调用 Next.js 内部 API 校验会话成员（与 Web 共用 `AUTH_SECRET`）。
 */
export async function verifyConversationMember(params: {
  userId: string;
  conversationId: number;
  webBaseUrl: string;
  authSecret: string;
}): Promise<boolean> {
  const url = `${params.webBaseUrl.replace(/\/$/, "")}/api/internal/verify-conversation-member`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-internal-secret": params.authSecret,
      },
      body: JSON.stringify({
        userId: params.userId,
        conversationId: params.conversationId,
      }),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { member?: boolean };
    return Boolean(data.member);
  } catch {
    return false;
  }
}
