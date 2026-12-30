import { attachDatabasePool } from "@vercel/functions";
import { MongoClient } from "mongodb";
import { ENVIRONMENT } from "./files.js";

let connection;

async function connect() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("Falta configurar MONGODB_URI");
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 4000, connectTimeoutMS: 4000 });
  if (process.env.VERCEL) attachDatabasePool(client);
  await client.connect();

  // Cada entorno tiene su base: un deploy de preview no toca las marcas reales
  const db = client.db(`linktree_${ENVIRONMENT}`);
  const brands = db.collection("marcas");
  const versions = db.collection("versiones");
  await Promise.all([
    brands.createIndex({ slug: 1 }, { unique: true }),
    brands.createIndex({ domains: 1 }, { unique: true, partialFilterExpression: { "domains.0": { $exists: true } } }),
    versions.createIndex({ brandId: 1, version: -1 }, { unique: true }),
  ]);
  return { client, brands, versions };
}

// Una sola conexión por instancia. Si falla, el próximo pedido vuelve a intentar.
export function database() {
  connection ??= connect().catch((err) => {
    connection = undefined;
    throw err;
  });
  return connection;
}
