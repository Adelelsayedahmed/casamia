// A gate in front of Mailpit for the email tests (research R9, FR-028): the backend sends through
// it, and a test closes it to make SMTP refuse the emails, then opens it again for the retry job.
// `useGate` must run before the test runner reads the settings, at the top of the test file.
import { connect, createServer, type Socket } from "node:net";
import { afterAll, beforeAll } from "@jest/globals";

export function useGate(port: number): { open: boolean } {
  const mailpit = Number(process.env.SMTP_PORT);
  process.env.SMTP_PORT = String(port);
  const gate = { open: true };
  const sockets = new Set<Socket>();
  const server = createServer((client) => {
    if (!gate.open) {
      client.destroy();
      return;
    }
    const upstream = connect(mailpit, process.env.SMTP_HOST);
    for (const socket of [client, upstream]) {
      sockets.add(socket);
      socket.on("close", () => sockets.delete(socket));
      socket.on("error", () => {
        client.destroy();
        upstream.destroy();
      });
    }
    client.pipe(upstream).pipe(client);
  });
  beforeAll(async () => {
    await new Promise<void>((resolve) => server.listen(port, resolve));
  });
  afterAll(async () => {
    for (const socket of sockets) socket.destroy();
    await new Promise((resolve) => server.close(resolve));
  });
  return gate;
}
