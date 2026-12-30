import { describe, expect, it } from "vitest";

const base = process.env.TEST_BASE_URL ?? "http://127.0.0.1:3000";
const origin = new URL(base).origin;

async function login(email: string, password: string): Promise<string> {
  const response = await fetch(`${base}/api/v1/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json", origin },
    body: JSON.stringify({ email, password }),
  });
  expect(response.status).toBe(200);
  return response.headers.getSetCookie?.().join("; ") ?? "";
}

describe("integration api", () => {
  it("loads public profile", async () => {
    const response = await fetch(`${base}/api/v1/public/forma-mebel/profile?locale=ru`);
    expect(response.status).toBe(200);
    const json = (await response.json()) as { name: string; slug: string };
    expect(json.slug).toBe("forma-mebel");
    expect(json.name).toBe("Forma Mebel");
  });

  it("creates and replays a lead", async () => {
    const key = crypto.randomUUID();
    const body = {
      intent: "QUOTE",
      name: "Интеграция Тест",
      phone: "+77001112233",
      consent: true,
      locale: "ru",
      website: "",
      formStartedAt: Date.now() - 5000,
    };
    const first = await fetch(`${base}/api/v1/public/forma-mebel/leads`, {
      method: "POST",
      headers: { "content-type": "application/json", "idempotency-key": key },
      body: JSON.stringify(body),
    });
    expect(first.status).toBe(201);
    const created = (await first.json()) as { id: string; number: number };
    const second = await fetch(`${base}/api/v1/public/forma-mebel/leads`, {
      method: "POST",
      headers: { "content-type": "application/json", "idempotency-key": key },
      body: JSON.stringify(body),
    });
    expect(second.status).toBe(200);
    const replay = (await second.json()) as { id: string };
    expect(replay.id).toBe(created.id);
  });

  it("isolates tenant leads", async () => {
    const forma = await login("owner-forma@example.kz", "DemoOwner_2026!");
    const astana = await login("owner-astana@example.kz", "DemoOwner_2026!");
    const formaLeads = (await fetch(`${base}/api/v1/admin/leads`, { headers: { cookie: forma } }).then((r) => r.json())) as {
      items: Array<{ name: string }>;
    };
    const astanaLeads = (await fetch(`${base}/api/v1/admin/leads`, { headers: { cookie: astana } }).then((r) => r.json())) as {
      items: Array<{ name: string }>;
    };
    expect(formaLeads.items.length).toBeGreaterThan(0);
    expect(astanaLeads.items.every((item) => item.name !== "Нурсултан Тестов")).toBe(true);
  });

  it("rejects unauthenticated admin access", async () => {
    const response = await fetch(`${base}/api/v1/admin/leads`);
    expect(response.status).toBe(401);
  });
});
