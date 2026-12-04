import { Connection, Client } from "@temporalio/client";
let cached: { address: string; namespace: string; client: Client } | undefined;
export async function temporalClient() {
  const address = process.env.TEMPORAL_ADDRESS ?? "localhost:7233",
    namespace = process.env.TEMPORAL_NAMESPACE ?? "default";
  if (cached?.address === address && cached.namespace === namespace)
    return cached.client;
  const connection = await Connection.connect({ address });
  cached = {
    address,
    namespace,
    client: new Client({ connection, namespace }),
  };
  return cached.client;
}
export async function closeTemporalClient() {
  if (cached) {
    await cached.client.connection.close();
    cached = undefined;
  }
}
